package ve.movicaracas.unc.edge

import android.content.Context

internal class UnitCalibration(context: Context, unitId: String) {
    private val prefs = context.getSharedPreferences("unc-edge-line-" + unitId,Context.MODE_PRIVATE)
    private val legacy = context.getSharedPreferences("unc-edge-config",Context.MODE_PRIVATE)
    private val legacyOwner = legacy.getString("bus","UNC-01")

    init {
        require(UNIT_ID_PATTERN.matches(unitId))
        if (!prefs.contains("ax") && unitId == legacyOwner && legacy.contains("ax")) {
            save(readFrom(legacy))
        }
    }

    fun read() = readFrom(prefs)

    private fun readFrom(values: android.content.SharedPreferences) = runCatching {
        CountLine(Point(values.getFloat("ax",.15f),values.getFloat("ay",.55f)),
            Point(values.getFloat("bx",.85f),values.getFloat("by",.55f)),values.getBoolean("invert",false))
    }.getOrDefault(CountLine.DEFAULT)

    fun save(line: CountLine) {
        prefs.edit().putFloat("ax",line.first.x).putFloat("ay",line.first.y)
            .putFloat("bx",line.second.x).putFloat("by",line.second.y).putBoolean("invert",line.inverted).apply()
    }
}
