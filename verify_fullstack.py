"""End-to-end verification for the Aqua Audit full-stack build.

Run the dev servers first (`npm run dev` at the repo root), then:

    python verify_fullstack.py
"""

import re
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

BASE = "http://localhost:5173"
ROOT = Path(__file__).resolve().parent
SHOTS = ROOT / "screenshots"
SHOTS.mkdir(exist_ok=True)

console_errors = []
page_errors = []
requests = []


def attach(page):
    page.on(
        "console",
        lambda message: console_errors.append(message.text)
        if message.type == "error" and "Failed to load resource" not in message.text
        else None,
    )
    page.on("pageerror", lambda error: page_errors.append(str(error)))
    page.on("request", lambda request: requests.append(request.url))


def visible_text(page, selector):
    locator = page.locator(selector)
    locator.first.wait_for(state="visible", timeout=15000)
    return locator.first.inner_text()


def wait_title(page, expected):
    page.wait_for_function(
        """(expected) => {
            const el = document.querySelector('.topbar h1');
            return el && el.textContent.trim() === expected;
        }""",
        arg=expected,
        timeout=15000,
    )


def check(condition, message):
    if not condition:
        raise AssertionError(message)
    print(f"  ok  {message}")


def main():
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="msedge", headless=True)
        context = browser.new_context(viewport={"width": 1440, "height": 1000})
        page = context.new_page()
        attach(page)

        # ---------------------------------------------------------------- gate
        page.goto(f"{BASE}/#/overview", wait_until="networkidle")
        check(
            "Water intelligence" in visible_text(page, ".auth-brand h1"),
            "login gate is shown before authentication",
        )
        page.screenshot(path=str(SHOTS / "01_login.png"), full_page=True)

        page.locator('input[name="username"]').fill("admin")
        page.locator('input[name="password"]').fill("not-the-password")
        page.get_by_role("button", name="Sign in to dashboard").click()
        error_text = visible_text(page, ".auth-error")
        check("Invalid username or password" in error_text, "bad credentials are rejected")

        # -------------------------------------------------------- admin log in
        page.locator(".cred-chip").first.click()
        page.wait_for_selector(".shell", timeout=15000)
        wait_title(page, "National briefing")
        check(page.locator(".nav-link").count() == 7, "administrator sees seven nav items")
        check("National briefing" in page.content(), "briefing page rendered after login")

        cookies = {cookie["name"]: cookie for cookie in context.cookies()}
        session_cookie = cookies.get("aqua.sid")
        check(session_cookie is not None, "session cookie is set")
        check(session_cookie.get("httpOnly") is True, "session cookie is HTTP-only")
        check(session_cookie.get("sameSite") == "Lax", "session cookie is SameSite=Lax")

        page.locator(".hero h2").wait_for()
        page.screenshot(path=str(SHOTS / "02_overview.png"), full_page=True)

        # ------------------------------------------------------- deep linking
        page.goto(f"{BASE}/#/model", wait_until="networkidle")
        wait_title(page, "Trained model results")
        check(page.locator(".summary-card").count() == 6, "model lab exposes six result cards")
        check(
            "Gradient Boosting" in page.content(),
            "trained model name is visible in the model lab",
        )
        page.screenshot(path=str(SHOTS / "03_model.png"), full_page=True)

        page.goto(f"{BASE}/#/districts", wait_until="networkidle")
        wait_title(page, "District profile")
        check(page.locator(".ring svg").count() == 1, "district ring renders")
        check(page.locator(".compare-row").count() >= 10, "district comparison renders")
        page.screenshot(path=str(SHOTS / "04_districts.png"), full_page=True)

        page.goto(f"{BASE}/#/audit", wait_until="networkidle")
        wait_title(page, "Model audit")
        check(page.locator(".bias-row").count() >= 10, "selection-bias lists render")
        page.screenshot(path=str(SHOTS / "05_audit.png"), full_page=True)

        page.goto(f"{BASE}/#/planner", wait_until="networkidle")
        wait_title(page, "Coverage planner")
        before = visible_text(page, ".plan-results")
        page.locator('input[type="range"]').fill("25")
        after = visible_text(page, ".plan-results")
        check(before != after, "planner recalculates when coverage changes")
        page.screenshot(path=str(SHOTS / "06_planner.png"), full_page=True)

        # ------------------------------------------------------------ dataset
        page.goto(f"{BASE}/#/data", wait_until="networkidle")
        wait_title(page, "District dataset")
        check(page.locator(".data-table .t-row").count() == 83, "dataset lists 83 districts")
        with page.expect_download() as download:
            page.get_by_role("button", name="Download CSV").first.click()
        check(
            download.value.suggested_filename == "pakistan_water_stress_districts.csv",
            "topbar CSV export downloads the district file",
        )
        page.locator(".search").fill("Multan")
        page.wait_for_function(
            "() => document.querySelectorAll('.data-table .t-row').length === 1",
            timeout=15000,
        )
        check(True, "search filters the dataset")
        page.locator(".search").fill("")
        page.wait_for_function(
            "() => document.querySelectorAll('.data-table .t-row').length === 83",
            timeout=15000,
        )
        page.screenshot(path=str(SHOTS / "07_data.png"), full_page=True)

        # -------------------------------------------------------------- admin
        page.goto(f"{BASE}/#/admin", wait_until="networkidle")
        wait_title(page, "Admin console")
        page.wait_for_function(
            "() => document.querySelectorAll('.admin-row').length === 2", timeout=15000
        )
        check(page.locator(".admin-row").count() == 2, "seed accounts are listed")
        self_row = page.locator(".admin-row", has_text="admin")
        check(
            self_row.locator("button", has_text="Delete").is_disabled(),
            "administrator cannot delete their own account",
        )

        page.get_by_label("Display name").fill("Field Analyst")
        page.get_by_label("Username").fill("field.analyst")
        page.get_by_label("Role").select_option("user")
        page.get_by_label("Temporary password").fill("field123")
        page.get_by_role("button", name="Create account").click()
        page.locator(".form-msg[data-kind='ok']").wait_for()
        page.wait_for_function(
            "() => document.querySelectorAll('.admin-row').length === 3", timeout=15000
        )
        check(
            "field.analyst" in page.locator(".admin-table").inner_text(),
            "new account appears in the table",
        )

        page.get_by_label("Display name").fill("Duplicate Analyst")
        page.get_by_label("Username").fill("field.analyst")
        page.get_by_label("Temporary password").fill("field123")
        page.get_by_role("button", name="Create account").click()
        duplicate = visible_text(page, ".form-msg[data-kind='error']")
        check("already in use" in duplicate, "duplicate usernames are rejected")

        field_row = page.locator(".admin-row", has_text="@field.analyst")
        field_row.get_by_role("button", name="Disable").click()
        page.locator(".toast", has_text="disabled").wait_for()
        page.wait_for_function(
            """() => {
                const row = [...document.querySelectorAll('.admin-row')].find((r) =>
                    r.textContent.includes('@field.analyst'));
                return row && row.textContent.includes('Disabled');
            }""",
            timeout=15000,
        )
        check(True, "account can be disabled")

        page.locator(".admin-row", has_text="@field.analyst").get_by_role(
            "button", name="Enable"
        ).click()
        page.locator(".toast", has_text="enabled").wait_for()

        page.locator(".admin-row", has_text="@field.analyst").get_by_role(
            "button", name="Reset password"
        ).click()
        dialog = page.locator("dialog.modal")
        dialog.wait_for(state="visible")
        dialog.locator("input[type='password']").nth(0).fill("newpass123")
        dialog.locator("input[type='password']").nth(1).fill("newpass123")
        dialog.get_by_role("button", name="Update password").click()
        page.locator(".toast", has_text="Password updated").wait_for()
        check(dialog.is_hidden(), "password dialog closes after a successful reset")

        page.once("dialog", lambda confirm: confirm.accept())
        page.locator(".admin-row", has_text="@field.analyst").get_by_role(
            "button", name="Delete"
        ).click()
        page.wait_for_function(
            "() => document.querySelectorAll('.admin-row').length === 2", timeout=15000
        )
        check(True, "account can be deleted")

        check(
            "Created @field.analyst" in page.locator(".activity-list").inner_text(),
            "activity trail records account creation",
        )
        page.screenshot(path=str(SHOTS / "08_admin.png"), full_page=True)

        page.once("dialog", lambda confirm: confirm.accept())
        page.get_by_role("button", name="Reset demo accounts").click()
        page.locator(".toast", has_text="Demo accounts restored").wait_for()
        check(True, "demo reset restores the seed accounts")

        # ----------------------------------------------------------- sign out
        page.get_by_role("button", name="Sign out").click()
        page.wait_for_selector(".auth-panel", timeout=15000)
        check(True, "sign out returns to the login screen")
        page.reload(wait_until="networkidle")
        check(
            "Water intelligence" in visible_text(page, ".auth-brand h1"),
            "session does not survive sign out",
        )

        # ------------------------------------------------------ analyst role
        page.locator(".cred-chip").nth(1).click()
        page.wait_for_selector(".shell", timeout=15000)
        check(page.locator(".nav-link").count() == 6, "analyst sees six nav items")
        check(
            page.locator(".nav-link", has_text="Admin").count() == 0,
            "admin nav entry is hidden from analysts",
        )

        page.goto(f"{BASE}/#/admin", wait_until="networkidle")
        page.wait_for_function("() => location.hash === '#/overview'", timeout=15000)
        check(True, "analyst is redirected away from the admin route")
        page.locator(".toast", has_text="Administrators only").wait_for()
        check(True, "analyst sees an access notice")

        status = page.evaluate(
            "async () => (await fetch('/api/users', { credentials: 'include' })).status"
        )
        check(status == 403, "admin API refuses analyst sessions with 403")

        page.keyboard.press("3")
        page.wait_for_function("() => location.hash === '#/model'", timeout=15000)
        check(True, "number-key shortcut navigates between pages")

        # --------------------------------------------------------- responsive
        page.set_viewport_size({"width": 390, "height": 844})
        page.goto(f"{BASE}/#/overview", wait_until="networkidle")
        overflow = page.evaluate(
            "() => document.documentElement.scrollWidth - window.innerWidth"
        )
        check(overflow <= 1, "mobile layout has no horizontal overflow")

        page.get_by_role("button", name="Sign out").click()
        page.wait_for_selector(".auth-panel", timeout=15000)
        overflow = page.evaluate(
            "() => document.documentElement.scrollWidth - window.innerWidth"
        )
        check(overflow <= 1, "mobile login has no horizontal overflow")
        page.screenshot(path=str(SHOTS / "09_login_mobile.png"), full_page=True)

        # ------------------------------------------------------------ hygiene
        allowed = re.compile(r"^(http://localhost:(5173|4000)|data:|blob:|about:)")
        external = sorted(
            {
                url
                for url in requests
                if url.startswith(("http://", "https://")) and not allowed.match(url)
            }
        )
        check(not external, f"no external requests (saw {external})")
        check(not page_errors, f"no uncaught page errors (saw {page_errors})")
        check(not console_errors, f"no console errors (saw {console_errors})")

        browser.close()

    print("\nAll full-stack checks passed. Screenshots in", SHOTS)


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"\nFAILED: {exc}", file=sys.stderr)
        print("Console errors:", console_errors, file=sys.stderr)
        print("Page errors:", page_errors, file=sys.stderr)
        sys.exit(1)
