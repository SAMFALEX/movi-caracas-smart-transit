package ve.movicaracas.unc.edge

import android.app.Application
import androidx.room.Room
import java.io.IOException
import kotlinx.coroutines.runBlocking
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], application = Application::class, manifest = Config.NONE)
class RoomQueueTest {
    @Test fun confirmsTwentyPersistedEventsAfterLostAcknowledgment() = runBlocking {
        val context = RuntimeEnvironment.getApplication()
        val filename = "offline-queue-test.db"
        context.deleteDatabase(filename)
        suspend fun <T> withDatabase(block: suspend (EdgeStore) -> T): T {
            val database = Room.databaseBuilder(context, EdgeStore::class.java, filename).build()
            return try { block(database) } finally { database.close() }
        }

        try {
            val ids = withDatabase { database ->
                val dao = database.events()
                repeat(20) { index ->
                    dao.record("UNC-TEST", if (index < 12) Direction.IN else Direction.OUT, null)
                }
                assertEquals(QueueDelivery.RETRY, drainPassengerQueue(dao) { throw IOException("4G offline") })
                assertEquals(4, dao.lastOccupancy("UNC-TEST"))
                dao.unconfirmed(50).map { it.id }.also { assertEquals(20, it.toSet().size) }
            }

            val stored = linkedMapOf<String, JSONObject>()
            var attempts = 0
            suspend fun simulatedServer(body: ByteArray): Int {
                val payload = JSONObject(body.toString(Charsets.UTF_8)).getJSONArray("events")
                val received = List(payload.length()) { payload.getJSONObject(it) }
                assertEquals(ids, received.map { it.getString("id") })
                for (event in received) stored.putIfAbsent(event.getString("id"), event)
                if (++attempts == 1) throw IOException("The server persisted the batch but its reply was lost")
                return 200
            }

            withDatabase { database ->
                val dao = database.events()
                assertEquals(ids, dao.unconfirmed(50).map { it.id })
                assertEquals(QueueDelivery.RETRY, drainPassengerQueue(dao, ::simulatedServer))
                assertEquals(20, dao.unconfirmed(50).size)
            }

            withDatabase { database ->
                val dao = database.events()
                assertEquals(QueueDelivery.SENT, drainPassengerQueue(dao, ::simulatedServer))
                assertEquals(QueueDelivery.SENT, drainPassengerQueue(dao, ::simulatedServer))
                assertEquals(2, attempts)
                assertEquals(20, stored.size)
                assertEquals(4, stored.values.last().getInt("currentOccupancy"))
                assertEquals(0, dao.unconfirmed(50).size)
            }
        } finally {
            context.deleteDatabase(filename)
        }
        Unit
    }
}

