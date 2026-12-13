# -*- coding: utf-8 -*-
"""Capture real gameplay screenshots for docs/promo/ and play a full game on
desktop (1440x900) and mobile (390x844). Run from the project root:

    python docs/capture-promo.py
"""
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "docs" / "promo"
OUT.mkdir(parents=True, exist_ok=True)


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def dismiss_guide(page):
    if page.locator("#btn-guide-ok").is_visible():
        page.click("#btn-guide-ok")
        page.wait_for_timeout(150)


def playable_card(page):
    cards = page.locator(".card.is-playable")
    return cards.first if cards.count() else None


def auto_play(page, max_steps=500, shot_on_chain=None):
    """Play until the result screen appears. Returns (steps, final_screen)."""
    steps = 0
    while steps < max_steps:
        steps += 1
        if page.locator("#screen-result").is_visible():
            return steps, "result"
        dismiss_guide(page)
        card = playable_card(page)
        if card is not None:
            card.click()
            page.wait_for_timeout(160)
            if shot_on_chain and not shot_on_chain["done"]:
                chain = page.locator("#chain-mult").inner_text().strip()
                if chain in ("×1.5", "×2.0", "×3.0"):
                    shot_on_chain["done"] = True
                    page.wait_for_timeout(80)
                    page.screenshot(path=str(shot_on_chain["path"]))
            continue
        end = page.locator("#btn-end")
        if end.is_enabled():
            end.click()
            page.wait_for_timeout(260)
        else:
            page.wait_for_timeout(220)
    return steps, "timeout"


def run(viewport, mobile, label, errors, promo_shot=None, chain_shot=None, difficulty=None):
    shot_mid = {"done": False, "path": str(chain_shot)} if chain_shot else None
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        ctx = browser.new_context(
            viewport=viewport,
            device_scale_factor=2,
            has_touch=mobile,
            is_mobile=mobile,
        )
        page = ctx.new_page()
        page.on("console", lambda m: errors.append(f"[{label}] console: {m.text}") if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append(f"[{label}] pageerror: {e}"))
        resp = page.goto("http://127.0.0.1:8133/", wait_until="load")
        assert resp and resp.status == 200, f"{label} HTTP {resp and resp.status}"
        page.wait_for_timeout(700)
        if difficulty:
            page.click(f'.diff-btn[data-diff="{difficulty}"]')
            page.wait_for_timeout(120)
        page.click("#btn-start")
        page.wait_for_timeout(300)
        dismiss_guide(page)
        if promo_shot:
            for _ in range(2):
                card = playable_card(page)
                if card is not None:
                    card.click()
                    page.wait_for_timeout(350)
            page.wait_for_timeout(250)
            page.screenshot(path=str(promo_shot))
        steps, final = auto_play(page, shot_on_chain=shot_mid)
        overflow = page.evaluate("document.documentElement.scrollWidth - window.innerWidth")
        version = page.locator("#app-version").inner_text().strip()
        if not mobile and final == "result":
            page.screenshot(path=str(OUT / "result.png"))
        print(f"{label}: final={final} steps={steps} overflow={overflow} version={version!r}")
        ctx.close()
        browser.close()
        return final, overflow


def main():
    errors = []
    srv = ThreadingHTTPServer(("127.0.0.1", 8133), partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    try:
        run({"width": 1440, "height": 900}, False, "desktop", errors,
            chain_shot=OUT / "desktop-battle.png", difficulty="novice")
        run({"width": 390, "height": 844}, True, "mobile", errors, OUT / "mobile-hand.png")
    finally:
        srv.shutdown()
    print("errors:", errors)
    assert not errors, "存在 console/pageerror"


if __name__ == "__main__":
    main()
