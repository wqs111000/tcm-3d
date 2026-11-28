"""Exercise the built atlas in Chrome. See LOCAL-LAN.md for setup."""
import argparse
from base64 import b64encode
from pathlib import Path
from time import monotonic

from playwright.sync_api import expect, sync_playwright


MODES = ("人体解剖", "经穴图谱", "部位图谱")
LESSONS = {
    "肩颈": "肩部骨架",
    "下背": "腰椎",
    "膝部": "膝部骨骼",
    "小腿与脚踝": "小腿后侧肌群",
    "髋臀": "髋关节骨架",
    "肘与前臂": "肘部骨架",
}


def mode(page, name):
    button = page.get_by_role("navigation", name="学习内容").get_by_role("button", name=name)
    button.click()
    expect(button).to_have_attribute("aria-pressed", "true")


def ready(page, url):
    page.goto(url, wait_until="networkidle")
    expect(page.locator(".study-stage canvas")).to_be_visible()
    expect(page.locator(".study-loading")).to_have_count(0, timeout=30_000)


def frame(page):
    # Let the scene consume the updated React state, then capture the rendered pixels.
    page.evaluate("new Promise(request => requestAnimationFrame(() => requestAnimationFrame(request)))")
    return page.locator(".study-stage canvas").screenshot()


def settled_frame(page):
    # WebGL can present the previous compositor frame just after a layer or mode change.
    deadline = monotonic() + 5
    previous = frame(page)
    while monotonic() < deadline:
        current = frame(page)
        if same_render(page, previous, current):
            return current
        previous = current
    raise AssertionError("The stationary model did not settle")


def same_render(page, before, after):
    if before == after:
        return True
    # Some GPU backends round a shaded channel differently by one at the same pose.
    return page.evaluate("""async urls => {
        const pixels = await Promise.all(urls.map(async url => {
            const image = new Image();
            image.src = url;
            await image.decode();
            const canvas = document.createElement("canvas");
            canvas.width = image.width;
            canvas.height = image.height;
            const ctx = canvas.getContext("2d");
            ctx.drawImage(image, 0, 0);
            return ctx.getImageData(0, 0, image.width, image.height).data;
        }));
        const [a, b] = pixels;
        return a.length === b.length && a.every((value, i) => Math.abs(value - b[i]) <= 1);
    }""", ["data:image/png;base64," + b64encode(image).decode("ascii") for image in (before, after)])


def layout(page, width, shots=None):
    baseline = None
    for index, name in enumerate(MODES):
        mode(page, name)
        page.evaluate("window.scrollTo(0, 0)")
        active = page.get_by_role("navigation", name="学习内容").locator('[aria-pressed="true"]')
        expect(active).to_have_count(1)
        expect(active).to_have_css("color", "rgb(255, 255, 255)")
        assert active.evaluate("(button) => getComputedStyle(button).backgroundColor") != "rgb(255, 255, 255)"
        boxes = [
            page.locator(selector).bounding_box()
            for selector in (".study-stage", ".study-camera")
        ]
        metrics = [(box["x"], box["y"], box["width"]) for box in boxes]
        baseline = metrics if baseline is None else baseline
        assert metrics == baseline, f"Model or toolbar shifted in {name} at {width}px"
        assert page.evaluate("document.documentElement.scrollWidth") == width, name
        if name == "经穴图谱":
            group = page.get_by_role("group", name="经穴显示选项")
            line = group.get_by_role("checkbox", name="显示经脉体表示意线")
            names = group.get_by_role("checkbox", name="显示穴名")
            left, right = line.bounding_box(), names.bounding_box()
            assert left["x"] + left["width"] < right["x"] and abs(left["y"]-right["y"]) < 1
            assert left["y"] < boxes[0]["y"]
            if width < 600:
                assert 44 <= boxes[1]["height"] <= 47
        if shots:
            page.screenshot(path=shots / f"{width}-{index + 1}.png", full_page=True)


def anatomy(page):
    mode(page, "人体解剖")
    expect(page.get_by_role("checkbox", name="骨骼", exact=True)).to_be_checked()
    original = frame(page)
    page.get_by_role("checkbox", name="肌肉", exact=True).check()
    assert frame(page) != original, "Adding the muscles should change the model"
    page.get_by_role("checkbox", name="肌肉", exact=True).uncheck()
    page.get_by_role("button", name="正面", exact=True).click()
    front = frame(page)
    page.get_by_role("button", name="背面", exact=True).click()
    assert frame(page) != front, "Back and front must differ"
    canvas = page.locator(".study-stage canvas")
    bounds = canvas.bounding_box()
    x, y = bounds["x"] + bounds["width"] / 2, bounds["y"] + bounds["height"] / 2
    before_drag = frame(page)
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x + 55, y + 22, steps=8)
    page.mouse.up()
    assert frame(page) != before_drag, "Dragging should change the rendered model"
    page.get_by_role("button", name="全身", exact=True).click()


def points(page):
    mode(page, "经穴图谱")
    search = page.get_by_role("searchbox", name="搜索穴位")
    results = page.get_by_role("list", name="穴位搜索结果")
    overview = page.locator(".acupoint-name:visible")
    expect(overview.first).to_be_visible()
    labels = overview.evaluate_all("""nodes => nodes.map(n => n.getBoundingClientRect().toJSON())""")
    for i, rect in enumerate(labels):
        for other in labels[:i]:
            assert (rect["right"] <= other["left"] or other["right"] <= rect["left"] or
                    rect["bottom"] <= other["top"] or other["bottom"] <= rect["top"]), "Overlapping acupoint names"
    name = overview.first.text_content()
    page.mouse.click(labels[0]["x"] + labels[0]["width"]/2, labels[0]["y"] + 9)
    expect(page.locator(".acupoint-name.is-selected:visible")).to_have_text(name)
    expect(overview).to_have_count(1)
    page.get_by_role("button", name="全身", exact=True).click()
    expect(page.locator(".acupoint-ring")).to_be_hidden()
    search.fill("xyz-没有结果")
    expect(page.get_by_text("没有匹配的穴位。")).to_be_visible()
    page.get_by_role("button", name="清空搜索").click()
    expect(search).to_be_focused()
    expect(results.get_by_role("listitem")).to_have_count(362)
    search.fill("GB 21")
    expect(results.get_by_role("listitem")).to_have_count(1)
    results.get_by_role("button", name="肩井 GB21 · 足少阳胆经").click()
    expect(page.get_by_role("heading", name="肩井 · GB21")).to_be_visible()
    page.get_by_role("button", name="人体右侧").click()
    expect(page.get_by_role("button", name="人体右侧")).to_have_attribute("aria-pressed", "true")
    selected = page.locator(".acupoint-name.is-selected:visible")
    expect(selected).to_have_text("肩井")
    expect(selected).to_have_attribute("data-side", "-1")
    toggle = page.get_by_role("checkbox", name="显示穴名")
    toggle.uncheck()
    expect(overview).to_have_count(0)
    expect(page.locator(".acupoint-ring")).to_be_visible()
    toggle.check()
    expect(selected).to_have_text("肩井")
    close_up = settled_frame(page)
    page.get_by_role("combobox", name="经脉").select_option("GB")
    expect(page.get_by_role("heading", name="肩井 · GB21")).to_have_count(0)
    assert not same_render(page, close_up, settled_frame(page)), "Clearing the selected point should restore the whole-body view"
    page.get_by_role("button", name="清空搜索").click()
    expect(results.get_by_role("listitem")).to_have_count(44)
    page.get_by_role("checkbox", name="显示经脉体表示意线").check()


def tap_focus(page, shots=None):
    canvas = page.locator(".study-stage canvas")
    def tap_at(x, y):
        box = canvas.bounding_box()
        canvas.tap(position={"x": x * box["width"], "y": y * box["height"]})

    mode(page, "人体解剖")
    page.get_by_role("button", name="正面", exact=True).tap()
    before = settled_frame(page)
    box = canvas.bounding_box()
    # Anatomical left is on the viewer's right in the front view.
    canvas.tap(position={"x": box["width"]/2 + box["height"]*.052, "y": box["height"]*.59})
    label = canvas.locator("..").locator(".anatomy-part-name")
    expect(label).to_have_text("左股骨")
    expect(label).to_be_visible()
    if shots:
        page.locator(".study-view").screenshot(path=shots / f"{page.viewport_size['width']}-femur.png")
    expect(page.locator("#study-panel .study-detail")).to_have_count(0)
    expect(page.get_by_role("button", name="单独观察")).to_have_count(0)
    assert not same_render(page, before, settled_frame(page))
    center = canvas.bounding_box()
    x, y = center["x"] + center["width"]/2, center["y"] + center["height"]/2
    page.mouse.move(x,y)
    page.mouse.down()
    page.mouse.move(x+90,y+18,steps=4)
    page.mouse.up()
    page.get_by_role("button", name="全身", exact=True).tap()
    expect(label).to_have_count(0)
    assert same_render(page, before, settled_frame(page))
    tap_at(.5, .11)
    expect(label).to_be_visible()
    assert all(not c.isascii() or not c.isalpha() for c in label.inner_text())
    page.get_by_role("button", name="全身", exact=True).tap()

    mode(page, "经穴图谱")
    toggle = page.get_by_role("checkbox", name="显示穴名")
    toggle.uncheck()
    page.get_by_role("combobox", name="经脉").select_option("LU")
    before = settled_frame(page)
    tap_at(.5, .27)  # Chest, between visible point markers.
    assert not same_render(page, before, settled_frame(page))
    expect(page.locator(".study-detail h3")).to_have_count(0)
    page.get_by_role("button", name="全身", exact=True).tap()
    assert same_render(page, before, settled_frame(page))
    page.reload()
    mode(page, "经穴图谱")
    expect(toggle).not_to_be_checked()
    toggle.check()
    search = page.get_by_role("searchbox", name="搜索穴位")
    search.fill("CV12")
    page.locator(".study-results button").click()
    expect(page.locator(".acupoint-name.is-selected:visible")).to_have_text("中脘")
    page.get_by_role("button", name="背面", exact=True).tap()
    expect(page.locator(".acupoint-view-status")).to_have_text("中脘 · 当前视角受遮挡")
    expect(page.locator(".acupoint-ring")).to_be_hidden()
    search.fill("LI1")
    page.get_by_role("button", name="商阳 LI1 · 手阳明大肠经", exact=True).click()
    expect(page.locator(".acupoint-view-status")).to_have_text("商阳 · 当前视角受遮挡")


def fullscreen_model(page):
    panel = page.locator("#study-model")
    canvas = panel.locator("canvas")
    for name in MODES:
        mode(page, name)
        before = canvas.bounding_box()
        if name == "部位图谱":
            panel.get_by_role("button", name="放大模型").click()
            page.mouse.move(0, 0)  # Exclude the zoom button hover colour from the frame comparison.
            zoomed = settled_frame(page)
        panel.get_by_role("button", name="全屏显示").click()
        close = panel.get_by_role("button", name="退出全屏")
        expect(close).to_be_visible()
        frame(page)
        assert panel.evaluate("""el => Math.abs(el.getBoundingClientRect().height - innerHeight) < 2
            && Math.abs(el.getBoundingClientRect().width - innerWidth) < 2""")
        assert canvas.bounding_box()["height"] > before["height"]
        expect(panel.get_by_role("button", name="全身", exact=True)).to_be_in_viewport()
        if name == "经穴图谱":
            panel.get_by_role("checkbox", name="显示经脉体表示意线").check()
        close.click()
        expect(panel.get_by_role("button", name="全屏显示")).to_be_visible()
        frame(page)
        assert abs(canvas.bounding_box()["height"] - before["height"]) < 1
        if name == "部位图谱":
            assert same_render(page, zoomed, settled_frame(page)), "Fullscreen lost the regional close-up"
    # Exercise the in-page fallback used by mobile browsers without the API.
    page.evaluate("Object.defineProperty(document, 'fullscreenEnabled', {configurable:true, value:false})")
    try:
        panel.get_by_role("button", name="全屏显示").click()
        expect(panel.get_by_role("button", name="退出全屏")).to_be_visible()
        page.keyboard.press("Escape")
        expect(panel.get_by_role("button", name="全屏显示")).to_be_focused()
    finally:
        page.evaluate("delete document.fullscreenEnabled")


def regional(page):
    mode(page, "部位图谱")
    region_choice = page.get_by_role("combobox", name="身体部位")
    structure = page.get_by_role("combobox", name="观察结构")
    for region, lesson in LESSONS.items():
        region_choice.select_option(label=region)
        expect(structure.locator("option:checked")).to_have_text(lesson)
        expect(page.get_by_role("heading", name=f"{region}的日常护理")).to_be_visible()
    region_choice.select_option(label="肩颈")
    structure.select_option(label="肩袖肌群")
    expect(page.locator(".lesson-reading")).to_contain_text("肩袖")
    before = frame(page)
    page.get_by_role("button", name="左冈下肌", exact=True).click()
    expect(page.locator(".study-highlight")).to_contain_text("左冈下肌")
    assert frame(page) != before, "Highlight should change the rendered mesh"
    page.get_by_role("button", name="左冈下肌", exact=True).click()
    canvas = page.locator(".study-stage canvas")
    bounds = canvas.bounding_box()
    canvas.tap(position={"x": bounds["width"] / 2, "y": bounds["height"] / 2})
    expect(page.locator(".study-highlight")).to_be_visible()
    expect(page.locator(".region-parts [aria-pressed=true]")).to_have_count(1)
    page.get_by_role("button", name="全身", exact=True).click()
    expect(page.locator(".study-view-heading")).to_contain_text("全身定位")
    page.get_by_role("button", name="局部", exact=True).click()
    expect(page.locator(".study-view-heading")).to_contain_text("局部观察")
    page.get_by_text("轻柔按摩", exact=True).click()
    expect(page.locator("details[open]")).to_contain_text("无外伤")
    page.get_by_text("资料来源", exact=True).last.click()
    expect(page.get_by_role("link", name="NCCIH 按摩的证据与风险")).to_be_visible()
    mode(page, "人体解剖")
    mode(page, "部位图谱")
    expect(structure.locator("option:checked")).to_have_text("肩袖肌群")


def mobile_reader(page, shots=None):
    mode(page, "部位图谱")
    region = page.get_by_role("combobox", name="身体部位")
    structure = page.get_by_role("combobox", name="观察结构")
    expect(region).to_be_in_viewport()
    region.select_option(label="肩颈")
    structure.select_option(label="肩部骨架")
    previous = page.get_by_role("button", name="上一个结构")
    following = page.get_by_role("button", name="下一个结构")
    expect(previous).to_be_disabled()
    for title in ("肩袖肌群", "三角肌", "斜方肌", "颈椎"):
        following.tap()
        expect(structure.locator("option:checked")).to_have_text(title)
    expect(following).to_be_disabled()
    previous.tap()
    expect(structure.locator("option:checked")).to_have_text("斜方肌")

    before = frame(page)
    page.get_by_role("button", name="放大模型").tap()
    assert frame(page) != before, "Single-handed zoom should enlarge the rendered specimen"
    enlarged = frame(page)
    page.get_by_role("button", name="缩小模型").tap()
    assert frame(page) != enlarged, "Zoom out should change the model"

    expect(page.get_by_role("link", name="选择部位")).to_have_count(0)
    panel = page.locator("#study-panel")
    canvas = page.locator(".study-stage canvas")
    if shots:
        structure.select_option(label="肩袖肌群")
        frame(page)
        page.screenshot(path=shots / f"{page.viewport_size['width']}-reader.png")
    region.select_option(label="下背")
    expect(structure.locator("option:checked")).to_have_text("腰椎")
    panel.evaluate("(el) => el.scrollTop = el.scrollHeight")
    assert panel.evaluate("(el) => el.scrollTop") > 0
    expect(canvas).to_be_in_viewport(ratio=.98)
    expect(page.get_by_role("link", name="回到模型")).to_have_count(0)
    expect(page.get_by_role("navigation", name="模型视角")).to_be_in_viewport()

    mode(page, "经穴图谱")
    expect(page.get_by_role("link", name="查找经穴")).to_have_count(0)
    expect(page.get_by_role("searchbox", name="搜索穴位")).to_be_in_viewport()
    page.get_by_role("searchbox", name="搜索穴位").fill("GB21")
    before_point = frame(page)
    page.get_by_role("button", name="肩井 GB21 · 足少阳胆经").tap()
    assert not same_render(page, before_point, frame(page)), "Point selection should reposition the model"
    expect(page.get_by_role("heading", name="肩井 · GB21")).to_be_visible()
    expect(page.locator(".acupoint-name.is-selected:visible")).to_have_text("肩井")
    if shots:
        page.locator(".study-view").screenshot(path=shots / f"{page.viewport_size['width']}-point-focus.png")
    expect(canvas).to_be_in_viewport(ratio=.98)
    expect(page.get_by_role("link", name="查看模型 ↑")).to_have_count(0)
    expect(page.get_by_role("heading", name="肩井 · GB21")).to_be_in_viewport()
    page.get_by_role("button", name="人体右侧").tap()
    expect(page.get_by_role("button", name="人体右侧")).to_have_attribute("aria-pressed", "true")

    mode(page, "人体解剖")
    expect(page.get_by_role("link", name="查看解剖层")).to_have_count(0)
    layers = page.get_by_role("group", name="解剖图层")
    status = page.locator(".layer-status")
    bone = layers.get_by_role("checkbox", name="骨骼", exact=True)
    muscle = layers.get_by_role("checkbox", name="肌肉", exact=True)
    expect(status).to_have_text("已显示 1 / 15 层")
    expect(muscle).to_be_in_viewport()
    page.evaluate("scrollTo(0, 0)")
    original = settled_frame(page)
    muscle.check()
    expect(status).to_have_text("已显示 2 / 15 层")
    assert frame(page) != original
    muscle.uncheck()
    bone.uncheck()
    expect(status).to_have_text("已显示 0 / 15 层")
    expect(page.get_by_text("勾选解剖图层即可显示模型")).to_be_visible()
    layers.get_by_role("checkbox").last.check()
    expect(status).to_have_text("已显示 1 / 15 层")
    assert layers.evaluate("(el) => el.scrollTop") > 0
    expect(canvas).to_be_in_viewport(ratio=.95)
    layers.get_by_role("checkbox").last.uncheck()
    bone.check()
    expect(status).to_have_text("已显示 1 / 15 层")
    page.evaluate("scrollTo(0, 0)")
    assert same_render(page, original, settled_frame(page)), "Restoring the same layers must restore the model"
    if shots:
        page.evaluate("scrollTo(0, 0)")
        page.screenshot(path=shots / f"{page.viewport_size['width']}-layers.png")



def disclosures(page, browser):
    # macOS WebKit uses Option-Tab to include links in sequential navigation.
    page.keyboard.press("Alt+Tab" if browser == "webkit" else "Tab")
    expect(page.get_by_role("link", name="跳到三维模型")).to_be_focused()
    sources = page.get_by_role("button", name="资料来源")
    sources.focus()
    sources.press("Enter")
    expect(page.get_by_role("dialog", name="资料来源与许可")).to_be_visible()
    page.keyboard.press("Escape")
    expect(page.get_by_role("dialog")).to_be_hidden()
    expect(sources).to_be_focused()


def unavailable(browser, url):
    page = browser.new_page()
    page.route("**/models/atlas.json", lambda route: route.fulfill(status=503))
    page.goto(url, wait_until="networkidle")
    expect(page.get_by_text("人体模型目录加载失败，请重新加载。")).to_be_visible()
    page.unroute("**/models/atlas.json")
    page.get_by_role("button", name="重新加载").click()
    expect(page.locator(".study-loading")).to_have_count(0, timeout=30_000)
    expect(page.locator(".study-stage canvas")).to_be_visible()
    page.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("url", help="URL of the running atlas")
    parser.add_argument("--screenshots", type=Path)
    parser.add_argument("--browser", choices=("chrome", "webkit"), default="chrome")
    options = parser.parse_args()
    if options.screenshots:
        options.screenshots.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as playwright:
        browser = (playwright.webkit.launch() if options.browser == "webkit" else
                   playwright.chromium.launch(channel="chrome", args=["--enable-unsafe-swiftshader"]))
        try:
            sizes = [(1440, 900, False), (390, 844, True), (525, 668, True), (320, 640, True), (844, 390, True)]
            for width, height, mobile in sizes:
                page = browser.new_page(viewport={"width": width, "height": height}, is_mobile=mobile, has_touch=mobile)
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.on("console", lambda message: errors.append(message.text) if message.type == "error" and "favicon" not in message.location.get("url", "") else None)
                ready(page, options.url)
                if width == 1440:
                    disclosures(page, options.browser)
                    anatomy(page)
                    points(page)
                if width in (390, 525):
                    tap_focus(page, options.screenshots)
                if width == 390:
                    regional(page)
                if width in (320, 390):
                    mobile_reader(page, options.screenshots)
                layout(page, width, options.screenshots)
                if width in (320, 525, 1440):
                    fullscreen_model(page)
                assert not errors, errors
                page.close()
                print(f"Passed: {width}×{height}")
            unavailable(browser, options.url)
            print("Passed: model load failure and retry")
        finally:
            browser.close()


if __name__ == "__main__":
    main()
