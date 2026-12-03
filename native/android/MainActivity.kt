package __PACKAGE__

import android.os.Bundle
import com.getcapacitor.BridgeActivity

class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        registerPlugin(FitPilotPlugin::class.java)
        super.onCreate(savedInstanceState)
    }
}
