package com.getinfinitary.app

import android.app.Application
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollToNode
import androidx.compose.ui.test.performTextInput
import com.getinfinitary.kit.PhoneRequest
import com.getinfinitary.kit.PhoneTaskGroup
import com.getinfinitary.kit.PhoneTaskList
import com.getinfinitary.kit.StandInComputer
import com.getinfinitary.kit.get
import com.getinfinitary.kit.list
import com.getinfinitary.kit.text
import com.getinfinitary.kit.whole
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonObject
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** Draws each screen as it stands after the computer refuses a press inside its answer. Never merged. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(application = Application::class, sdk = [35], qualifiers = "w411dp-h891dp-xxhdpi")
class RefusalPicturesTest : PhoneScreenFixture() {
    private val free = StandInComputer.recorded("PhoneRowMoves.generated.json")["readings"].list
        .single { it["name"].text == "backlog, free to start" }["row"]!!
    private val refused = mapOf("ok" to false, "text" to "INF-3101 \"Chart the outer harbour\" is already starting.")

    private fun answerPress(computer: StandInComputer, channel: String, value: Any) {
        until { computer.invokes.any { it["channel"].text == channel } }
        computer.frame("t" to "result", "id" to computer.invokes.last { it["channel"].text == channel }["id"].whole, "ok" to true, "value" to value)
        frames(40) { false }
        compose.waitForIdle()
    }

    private fun tasks(): StandInComputer {
        val several = StandInComputer.recorded("PhoneTaskList.generated.json")["readings"].list
            .single { it["name"].text == "several projects" }["board"]!!
        val board = JsonObject(several.jsonObject + ("tasks" to JsonArray(several["tasks"].list + free)))
        val computer = StandInComputer(mapOf(PhoneRequest.`board`.raw to board, PhoneRequest.`detail`.raw to free))
        inReach(computer)
        compose.onNodeWithTag("tab-tasks").performClick()
        val group = "group-${PhoneTaskList.Section.group(PhoneTaskGroup.backlog).id}"
        compose.onNodeWithTag("tasks-list").performScrollToNode(hasTestTag(group))
        compose.onNodeWithTag(group).performClick()
        compose.onNodeWithTag("tasks-list").performScrollToNode(hasTestTag("row-start-${free["id"].text}"))
        return computer
    }

    @Test fun aRefusedStartOnItsRow() {
        val computer = tasks()
        compose.onNodeWithTag("row-start-${free["id"].text}", useUnmergedTree = true).performClick()
        answerPress(computer, PhoneRequest.`run`.raw, refused)
        picture("refusal-start-row")
    }

    @Test fun aRefusedStartOnItsRecord() {
        val computer = tasks()
        compose.onNodeWithTag("task-${free["id"].text}").performClick()
        until { computer.answer(only = PhoneRequest.`detail`.raw); showing("start-task") }
        compose.onNodeWithTag("start-task", useUnmergedTree = true).performClick()
        answerPress(computer, PhoneRequest.`run`.raw, refused)
        picture("refusal-start-record")
    }

    private fun refusedChoice(name: String, dark: Boolean) {
        val computer = StandInComputer()
        inReach(computer, dark = dark)
        val reply = hasTestTag("card-reply") and hasAnyAncestor(hasTestTag("card-c-chart"))
        until { compose.onAllNodes(reply).fetchSemanticsNodes().isNotEmpty() }
        compose.onNode(reply).performTextInput("Print it at chart size.")
        compose.waitForIdle()
        compose.onNodeWithTag("card-action-publish").performClick()
        answerPress(computer, "inf:cards:act",
            mapOf("refusal" to "This action changed or still waits for other work. Read its current card before confirming."))
        picture(name)
    }

    @Test fun aRefusedChoice() = refusedChoice("refusal-choice", dark = false)

    @Test @Config(qualifiers = "+night") fun aRefusedChoiceInDark() = refusedChoice("refusal-choice-dark", dark = true)
}
