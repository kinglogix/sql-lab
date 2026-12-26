import XCTest

/// CI only (native/scripts/ci_ios_shots.py): a first run on an iPhone, through the welcome screens to a real query,
/// then a relaunch. A UI-test bundle: it is never part of the app that ships.
final class AppUITests: XCTestCase {
    private var app: XCUIApplication!
    private var failed = false
    private var web: XCUIElement { app.webViews.firstMatch }
    private let env = ProcessInfo.processInfo.environment

    private func log(_ line: String) {
        print(line)
        guard let path = env["CHECK_LOG"] else { return }
        let data = Data((line + "\n").utf8)
        if let file = FileHandle(forWritingAtPath: path) {
            file.seekToEndOfFile(); file.write(data); file.closeFile()
        } else {
            FileManager.default.createFile(atPath: path, contents: data)
        }
    }

    private func shot(_ name: String) {
        guard let dir = env["SHOTS_DIR"] else { return }
        do {
            try XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: "\(dir)/\(name).png"))
            log("screenshot \(name)")
        } catch { log("FAIL screenshot \(name): \(error)") }
    }

    /// What is on screen, for the report: this is all that can be read when something is missing.
    private func onScreen() -> String {
        let labels = app.debugDescription.split(separator: "\n").compactMap { line -> String? in
            let text = String(line)
            guard text.contains("label: '") || text.contains("value: ") else { return nil }
            let kind = text.trimmingCharacters(in: CharacterSet(charactersIn: " →")).split(separator: ",").first ?? ""
            guard let start = text.range(of: "label: '") else { return nil }
            return "\(kind):\(text[start.upperBound...].prefix(30).split(separator: "'").first ?? "")"
        }
        return String(labels.joined(separator: " | ").prefix(380))
    }

    @discardableResult
    private func check(_ ok: Bool, _ what: String) -> Bool {
        log((ok ? "ok   " : "FAIL ") + what)
        if !ok {
            log("on screen: " + onScreen())
            if !failed { failed = true; shot("ios-first-failure") }
            XCTFail(what)
        }
        return ok
    }

    private func button(_ label: String) -> XCUIElement { web.buttons[label].firstMatch }
    private func button(containing text: String) -> XCUIElement {
        web.buttons.matching(NSPredicate(format: "label CONTAINS %@", text)).firstMatch
    }
    private func text(containing part: String) -> XCUIElement {
        web.staticTexts.matching(NSPredicate(format: "label CONTAINS %@", part)).firstMatch
    }

    @discardableResult
    private func tap(_ element: XCUIElement, _ name: String, wait: TimeInterval = 30) -> Bool {
        guard element.waitForExistence(timeout: wait) else { return check(false, "on screen: \(name)") }
        element.tap()
        log("tapped \(name)")
        sleep(2)
        return true
    }

    private var keyboard: XCUIElement { app.keyboards.firstMatch }

    /// The key is on screen and ends above the top of the software keyboard.
    private func checkAbove(_ key: XCUIElement, _ name: String) {
        guard key.waitForExistence(timeout: 15) else { check(false, "key bar shows \(name)"); return }
        let k = key.frame, b = keyboard.frame
        check(k.height > 0 && k.minY > 0 && k.maxY <= b.minY + 1,
              "\(name) key is fully above the keyboard (key bottom \(Int(k.maxY)), keyboard top \(Int(b.minY)))")
    }

    /// The first button with this label that is on screen between the status bar and the keyboard.
    private func buttonAboveKeyboard(_ label: String) -> XCUIElement? {
        let top = keyboard.exists ? keyboard.frame.minY : app.frame.maxY
        return web.buttons.matching(NSPredicate(format: "label == %@", label)).allElementsBoundByIndex.first {
            $0.frame.height > 0 && $0.frame.minY >= 40 && $0.frame.maxY <= top + 1
        }
    }

    /// The HTML that shows before the app has started has a Tutor tab; the started app takes it away.
    private func waitUntilStarted() {
        for _ in 0..<30 where button("Tutor").exists { sleep(1) }
        sleep(3)
    }

    /// Home button first, so the app saves as it would on a phone; then a cold start.
    private func restart() {
        XCUIDevice.shared.press(.home)
        sleep(6)
        app.terminate()
        app.launch()
    }

    func testFirstQueryAndRelaunch() {
        continueAfterFailure = true   // later stages still say what they can
        app = XCUIApplication()
        app.launch()

        // the opening: a real query built from the glowing keys, before any question about the learner
        let count = button("Count them")
        check(count.waitForExistence(timeout: 120), "the first screen is Sky's shelf")
        shot("ios-0-opening")
        tap(count, "Count them"); tap(button("Ask it something"), "Ask it something", wait: 60)
        shot("ios-0-table")
        tap(button("Run"), "Run on the shelf", wait: 60); tap(button("Show me a real shop"), "Show me a real shop", wait: 60)
        let skip = button("Skip")
        check(skip.waitForExistence(timeout: 60), "then a real shop, on the editor")
        shot("ios-0-shop")
        tap(button("SELECT"), "SELECT key"); tap(button("star"), "* key"); tap(button("FROM"), "FROM key")
        tap(button(containing: "Insert Products"), "Products suggestion")
        shot("ios-0a-built")
        tap(button("Run"), "Run")
        let done = button("Continue")
        check(done.waitForExistence(timeout: 30), "Run brings back the products")
        shot("ios-0b-first-answer")
        if done.exists { tap(done, "Continue") } else if skip.exists { tap(skip, "Skip") }
        // one step alone: change the table and run it, or skip
        let alone = text(containing: "Your turn")
        check(alone.waitForExistence(timeout: 20), "one step alone follows")
        shot("ios-0c-your-turn")
        if button("Skip").waitForExistence(timeout: 5) { tap(button("Skip"), "Skip") }

        // welcome: name
        let name = web.textFields.firstMatch
        check(name.waitForExistence(timeout: 120), "the welcome screen appears")
        shot("ios-1-welcome")
        name.tap()
        if !keyboard.waitForExistence(timeout: 20) { log("note no keyboard after the first tap: tapping the name again"); name.tap() }
        check(keyboard.waitForExistence(timeout: 20), "the software keyboard appears for the name")
        name.typeText("Sam\n")
        sleep(3)

        // the level sits under the name, on the same screen
        let level = button(containing: "I write SQL regularly")
        if !level.waitForExistence(timeout: 10) && button(containing: "Skip").exists { tap(button(containing: "Skip"), "Skip") }
        check(level.waitForExistence(timeout: 20), "the level question appears")
        shot("ios-2-level")
        tap(level, "I write SQL regularly")
        // one optional question: what they already work with
        let excel = web.descendants(matching: .any).matching(NSPredicate(format: "label == %@", "Excel")).firstMatch   // iOS calls a chip that stays pressed a toggle, not a button
        check(excel.waitForExistence(timeout: 20), "it asks what they already work with")
        shot("ios-2b-tools")
        tap(excel, "Excel")
        tap(button(containing: "Continue"), "Continue")

        // placement cards: their close button has to be clear of the status bar (about 60 points here) to be tappable
        let close = button("Close cards")
        if close.waitForExistence(timeout: 30) {
            check(close.frame.minY >= 40, "placement cards: the close button is below the status bar (its top is at \(Int(close.frame.minY)))")
            tap(close, "Close cards")
        }
        if !button("Practice").waitForExistence(timeout: 10) {
            log("the cards did not close: leaving them by restarting the app")
            restart()
        }
        check(button("Practice").waitForExistence(timeout: 60), "Home with the tab bar")
        waitUntilStarted()
        shot("ios-3-home")
        tap(button("Practice"), "Practice tab")
        let world = button(containing: "Keep Northwind")   // the first visit asks which practice world
        if world.waitForExistence(timeout: 8) { tap(world, "Northwind world") }
        // the Practice front page: its big button is lesson 1 for a beginner, so pick a question from the first topic
        let start = button(containing: "Start here")
        check(start.waitForExistence(timeout: 20), "Practice opens on its front page")
        shot("ios-3b-practice-page")
        tap(button(containing: "Read a table, pick what to show"), "Your first query")
        let first = button(containing: "List suppliers, find Osaka")
        check(first.waitForExistence(timeout: 20), "the topic lists its questions")
        tap(first, "the first question")

        // the editor: tap the empty line just under the starter comment, well clear of the key bar's chips
        let comment = text(containing: "ables you need")
        check(comment.waitForExistence(timeout: 30), "Practice shows the editor")
        if !comment.isHittable { web.swipeUp(); sleep(2) }
        shot("ios-4-practice")
        var y = comment.frame.maxY + 35
        if button("SELECT").exists {
            log("note the key bar is already showing before the editor is tapped (keyboard up: \(keyboard.exists))")
            y = min(y, button("SELECT").frame.minY - 75)
        }
        app.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: comment.frame.midX, dy: y)).tap()
        check(keyboard.waitForExistence(timeout: 20), "the software keyboard appears in the editor")
        sleep(3)
        shot("ios-5-keyboard")
        checkAbove(button("SELECT"), "SELECT")
        // Run is on the key bar when the editor snaps to the keyboard, else on the strip above the editor
        let barRun = buttonAboveKeyboard("Run the query")
        log("note Run on the key bar itself: \(barRun == nil ? "no" : "yes")")
        check(barRun != nil || buttonAboveKeyboard("Run") != nil, "a Run button is visible with the keyboard up")

        // SELECT * FROM Suppliers, from the key bar; three letters on the keyboard bring up the table's chip
        tap(button("SELECT"), "SELECT key", wait: 5)
        tap(button("star"), "* key", wait: 5)
        tap(button("FROM"), "FROM key", wait: 5)
        app.typeText("Sup")
        sleep(2)
        tap(button("Insert Suppliers table"), "Suppliers chip", wait: 10)
        shot("ios-6-typed")
        if let run = buttonAboveKeyboard("Run the query") ?? buttonAboveKeyboard("Run") {
            tap(run, "Run")
        } else {
            check(false, "a Run button is visible after typing")
        }
        check(text(containing: "29 rows · 8 columns").waitForExistence(timeout: 30), "Run returns 29 rows")
        shot("ios-7-result")

        // leave and come back
        restart()
        let kept = text(containing: "ables you need")
        let resumed = kept.waitForExistence(timeout: 60)
        if !resumed && button("Practice").exists { 
            tap(button("Practice"), "Practice tab")
            let go = button(containing: "Carry on"), first = button(containing: "Start here")
            if go.waitForExistence(timeout: 10) { tap(go, "Carry on") } else if first.exists { tap(button(containing: "Read a table, pick what to show"), "Your first query"); tap(button(containing: "List suppliers, find Osaka"), "the first question", wait: 10) }
        }
        check(kept.waitForExistence(timeout: 20), "after relaunch the question is open again" + (resumed ? "" : " (from the Practice tab)"))
        check(text(containing: "SELECT").exists && text(containing: "FROM").exists, "after relaunch the draft query is still there")
        check(!web.textFields["Name or nickname"].exists, "after relaunch it does not start over")
        waitUntilStarted()
        shot("ios-8-relaunch")
    }
}
