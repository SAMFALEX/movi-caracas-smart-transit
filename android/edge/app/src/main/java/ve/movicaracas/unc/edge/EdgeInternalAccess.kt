package ve.movicaracas.unc.edge

import java.security.MessageDigest
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec

internal object EdgeInternalAccess {
    private const val SALT = "c4518a8ae8373e5e62d422dd6b928700"
    private const val DEMO_HASH = "0387c40d3cf4e3814e734fa3c50ec467a9b38312d594c6318869eb6a5740b7b6"

    fun verify(code: String, password: String): Boolean {
        if (!code.matches(Regex("[0-9]{4}")) || password.length !in 1..128) return false
        val secret = (code + ":" + password).toCharArray()
        val settings = PBEKeySpec(secret,decode(SALT),100_000,256)
        return try {
            val hash = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(settings).encoded
            MessageDigest.isEqual(hash,decode(DEMO_HASH))
        } finally {
            secret.fill(Char.MIN_VALUE)
            settings.clearPassword()
        }
    }

    private fun decode(value: String) = value.chunked(2).map { it.toInt(16).toByte() }.toByteArray()
}
