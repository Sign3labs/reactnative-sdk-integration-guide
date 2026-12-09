import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  IntelligenceError,
  Sign3Intelligence,
  type IntelligenceResponse,
} from 'react-native-intelligence-sign3';

/**
 * Minimal SDK integration screen.
 *
 * There is deliberately no product UI here: one CTA calls getIntelligence() and the full response
 * is printed to the device log under the `SDKIntegration` tag. This mirrors the native TestSdk app's
 * purpose (verify the dependency, init and one intelligence call), not the XYZ Bank demo.
 */
const TAG = 'SDKIntegration';

function describe(e: unknown): string {
  if (e instanceof IntelligenceError) {
    return `${e.code} ${e.requestId ? `(requestId: ${e.requestId})` : ''}\n${e.errorMessage}`;
  }
  return e instanceof Error ? e.message : String(e);
}

function log(message: string) {
  console.log(`[${TAG}] ${message}`);
}

function logBlock(label: string, text: string) {
  const lines = text.split('\n');
  log(`${label} (${lines.length} lines)`);
  lines.forEach((line) => console.log(`[${TAG}] ${line}`));
}

function summary(result: IntelligenceResponse): string {
  const lines = [
    ['requestId', result.requestId],
    ['sessionId', result.sessionId],
    ['deviceId', result.deviceId],
    ['newDevice', result.newDevice],
    ['deviceRiskScore', result.deviceRiskScore],
    ['sessionRiskScore', result.sessionRiskScore],
    ['rooted', result.rooted],
    ['emulator', result.emulator],
    ['vpn', result.vpn],
    ['proxy', result.proxy],
    ['cloned', result.cloned],
    ['geoSpoofed', result.geoSpoofed],
    ['hooking', result.hooking],
    ['appTampering', result.appTampering],
    ['mirroredScreen', result.mirroredScreen],
    ['remoteAppProviders', result.remoteAppProviders],
    ['remoteAppProvidersCount', result.remoteAppProvidersCount],
    ['factoryReset', result.factoryReset],
    ['genuineInstall', result.genuineInstall],
    ['ip', result.ip],
    ['clientUserIds', result.clientUserIds?.join(', ')],
  ];
  return lines.map(([key, value]) => `${String(key).padEnd(22)}: ${String(value)}`).join('\n');
}

export default function App() {
  const [ready, setReady] = useState<boolean | null>(null);
  const [sessionId, setSessionId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        log(`platform=${Platform.OS} version=${String(Platform.Version)}`);
        const status = await Sign3Intelligence.getInitStatus();
        log(`init status=${status}`);
        const initialized = await Sign3Intelligence.waitForReady(15000);
        if (!alive) return;
        setReady(initialized);
        log(`ready=${initialized}`);
        if (initialized) {
          const id = await Sign3Intelligence.getSessionId();
          if (!alive) return;
          setSessionId(id);
          log(`sessionId=${id}`);
        }
      } catch (e) {
        if (!alive) return;
        setReady(false);
        setError(describe(e));
        log(`initialisation error: ${describe(e)}`);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const getIntelligence = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const started = Date.now();
    log(`getIntelligence() start ${new Date(started).toISOString()}`);

    try {
      await Sign3Intelligence.setCaptureContext('sdk_integration', {
        entry: 'get_intelligence_cta',
        platform: Platform.OS,
      });
      const captureId = await Sign3Intelligence.startAnalyzingBehaviour();
      log(`captureId=${JSON.stringify(captureId)}`);

      const response = await Sign3Intelligence.getIntelligence();
      const elapsed = Date.now() - started;

      log(`getIntelligence() success in ${elapsed} ms`);
      logBlock('summary', summary(response));
      logBlock('response', JSON.stringify(response, null, 2));

      await Sign3Intelligence.stopAnalyzingBehaviour();
      log('behaviour stopped');
    } catch (e) {
      setError(describe(e));
      log(`getIntelligence() error: ${describe(e)}`);
      try {
        await Sign3Intelligence.stopAnalyzingBehaviour();
      } catch {
        // ignore cleanup failure
      }
    } finally {
      setBusy(false);
    }
  }, [busy]);

  const statusText = busy
    ? 'Requesting intelligence… check the logs.'
    : ready === null
      ? 'Initialising Sign3 SDK…'
      : ready
        ? 'Tap the button to fetch device intelligence.'
        : 'SDK is not ready. Check the logs and credentials.';

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Sign3 Device Intelligence</Text>
        <Text style={styles.mono}>
          sessionId: {sessionId || 'not ready yet'}
        </Text>
        <Text style={styles.mono}>log tag: [{TAG}]</Text>

        <Pressable
          testID="get-intelligence"
          style={({ pressed }) => [
            styles.button,
            pressed && styles.buttonPressed,
            busy && styles.buttonDisabled,
          ]}
          onPress={getIntelligence}
          disabled={busy}
        >
          <Text style={styles.buttonText}>Get Intelligence</Text>
        </Pressable>

        <View style={styles.statusRow}>
          {busy ? <ActivityIndicator color="#1570EF" /> : null}
          <Text style={[styles.status, busy && styles.statusBusy]}>
            {statusText}
          </Text>
        </View>

        {error ? <Text style={styles.error}>Error: {error}</Text> : null}

        <Text style={styles.hint}>
          The full JSON response is printed to logcat / Xcode console under the{' '}
          {TAG} tag. This screen has no bank UI on purpose — it is a library
          integration test.
        </Text>

        <Text style={styles.hintMono}>
          adb logcat -s ReactNativeJS:V | grep {TAG}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FFFFFF' },
  content: { padding: 24, paddingTop: 40 },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 16,
  },
  mono: {
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace' }),
    fontSize: 12,
    color: '#4B5563',
    marginBottom: 4,
  },
  button: {
    height: 50,
    borderRadius: 8,
    backgroundColor: '#1570EF',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 24,
    marginBottom: 16,
  },
  buttonPressed: { opacity: 0.8 },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  statusRow: { flexDirection: 'row', alignItems: 'center' },
  status: { fontSize: 14, color: '#374151', marginLeft: 8 },
  statusBusy: { color: '#1570EF' },
  error: {
    marginTop: 14,
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#FEF3F2',
    color: '#B42318',
    fontSize: 12,
    lineHeight: 18,
  },
  hint: {
    marginTop: 28,
    fontSize: 12,
    lineHeight: 18,
    color: '#6B7280',
  },
  hintMono: {
    marginTop: 12,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace' }),
    fontSize: 11,
    color: '#6B7280',
  },
});
