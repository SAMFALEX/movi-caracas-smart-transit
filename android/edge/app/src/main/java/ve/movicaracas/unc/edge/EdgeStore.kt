package ve.movicaracas.unc.edge

import android.content.Context
import android.location.Location
import androidx.room.Dao
import androidx.room.Database
import androidx.room.Entity
import androidx.room.Index
import androidx.room.Insert
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.Room
import androidx.room.RoomDatabase
import androidx.room.Transaction
import java.util.UUID

@Entity(tableName = "passenger_events", indices = [Index("id", unique = true), Index("busId"), Index("synced")])
internal data class PassengerEvent(
    @PrimaryKey(autoGenerate = true) val seq: Long = 0,
    val id: String,
    val busId: String,
    val direction: String,
    val currentOccupancy: Int,
    val timestamp: Long,
    val latitude: Double?,
    val longitude: Double?,
    val synced: Boolean = false
)

@Dao
internal abstract class PassengerEventDao {
    @Query("SELECT currentOccupancy FROM passenger_events WHERE busId=:busId ORDER BY seq DESC LIMIT 1")
    abstract suspend fun lastOccupancy(busId: String): Int?

    @Insert
    protected abstract suspend fun insert(event: PassengerEvent)

    @Query("SELECT * FROM passenger_events WHERE synced=0 ORDER BY seq LIMIT :limit")
    abstract suspend fun unconfirmed(limit: Int): List<PassengerEvent>

    @Query("UPDATE passenger_events SET synced=1 WHERE id IN (:ids)")
    abstract suspend fun confirm(ids: List<String>)

    @Transaction
    open suspend fun record(busId: String, direction: Direction, location: Location?): Int {
        val aboard = lastOccupancy(busId) ?: 0
        val occupancy = if (direction == Direction.IN) aboard + 1 else (aboard - 1).coerceAtLeast(0)
        insert(PassengerEvent(
            id = UUID.randomUUID().toString(), busId = busId, direction = direction.name,
            currentOccupancy = occupancy, timestamp = System.currentTimeMillis(),
            latitude = location?.latitude, longitude = location?.longitude
        ))
        return occupancy
    }
}

@Database(entities = [PassengerEvent::class], version = 1)
internal abstract class EdgeStore : RoomDatabase() {
    abstract fun events(): PassengerEventDao

    companion object {
        @Volatile private var instance: EdgeStore? = null
        fun get(context: Context): EdgeStore = instance ?: synchronized(this) {
            instance ?: Room.databaseBuilder(
                context.applicationContext, EdgeStore::class.java, "unc-edge.db"
            ).build().also { instance = it }
        }
    }
}
