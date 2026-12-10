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

function text(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  if (Array.isArray(value)) return value.length ? value.join(', ') : '[]';
  return String(value);
}

function resultRows(result: IntelligenceResponse): Array<[string, string]> {
  const meta = (result.deviceMeta ?? {}) as Record<string, unknown>;
  const ip = (result.ipDetails ?? {}) as Record<string, unknown>;
  const sim = (result.simInfo ?? {}) as Record<string, unknown>;
  const ipDetails = [ip.country, ip.city, `fraudScore=${ip.fraudScore ?? 0}`]
    .filter(Boolean)
    .join(', ');
  const device = [
    meta.brand,
    meta.model,
    meta.androidVersion
      ? `Android ${meta.androidVersion}`
      : meta.iOSVersion
        ? `iOS ${meta.iOSVersion}`
        : '',
  ]
    .filter(Boolean)
    .join(', ');

  return [
    ['requestId', text(result.requestId)],
    ['sessionId', text(result.sessionId)],
    ['deviceId', text(result.deviceId)],
    ['newDevice', text(result.newDevice)],
    ['deviceRiskScore', Number(result.deviceRiskScore ?? 0).toFixed(1)],
    ['sessionRiskScore', Number(result.sessionRiskScore ?? 0).toFixed(1)],
    ['rooted', text(result.rooted)],
    ['emulator', text(result.emulator)],
    ['vpn', text(result.vpn)],
    ['proxy', text(result.proxy)],
    ['cloned', text(result.cloned)],
    ['geoSpoofed', text(result.geoSpoofed)],
    ['hooking', text(result.hooking)],
    ['appTampering', text(result.appTampering)],
    ['mirroredScreen', text(result.mirroredScreen)],
    [
      'remoteAppProviders',
      `${text(result.remoteAppProviders)} (${result.remoteAppProvidersCount ?? 0})`,
    ],
    ['factoryReset', text(result.factoryReset)],
    ['genuineInstall', text(result.genuineInstall)],
    ['ip', text(result.ip)],
    ['clientUserIds', Array.isArray(result.clientUserIds) ? `[${result.clientUserIds.join(', ')}]` : '[]'],
    ['ipDetails', ipDetails || 'null'],
    ['simInfo', `totalSimUsed=${sim.totalSimUsed ?? -1}`],
    ['device', device || 'null'],
  ];
}

export default function App() {
  const [ready, setReady] = useState<boolean | null>(null);
  const [sessionId, setSessionId] = useState('');
  const [captureId, setCaptureId] = useState('');
  const [result, setResult] = useState<IntelligenceResponse | null>(null);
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
    setResult(null);
    const started = Date.now();
    log(`getIntelligence() start ${new Date(started).toISOString()}`);

    try {
      await Sign3Intelligence.setCaptureContext('sdk_integration', {
        entry: 'get_intelligence_cta',
        platform: Platform.OS,
      });
      const capture = await Sign3Intelligence.startAnalyzingBehaviour();
      setCaptureId(capture);
      log(`captureId=${JSON.stringify(capture)}`);

      const response = await Sign3Intelligence.getIntelligence();
      const elapsed = Date.now() - started;
      setResult(response);

      log(`getIntelligence() success in ${elapsed} ms`);
      logBlock(
        'summary',
        resultRows(response)
          .map(([key, value]) => `${key.padEnd(22)}: ${value}`)
          .join('\n')
      );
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

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.title}>Sign3 Device Intelligence</Text>

        <Text style={styles.monoLabel}>sessionId:</Text>
        <Text selectable style={styles.monoValue}>
          {sessionId || 'not ready yet'}
        </Text>

        <Text style={[styles.monoLabel, styles.captureLabel]}>captureId:</Text>
        <Text selectable style={styles.monoValue}>
          {captureId || 'not captured yet'}
        </Text>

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

        {busy ? (
          <ActivityIndicator style={styles.spinner} color="#5A54A4" />
        ) : null}

        {error ? <Text style={styles.error}>Error: {error}</Text> : null}

        {result ? (
          <>
            <Text style={styles.resultTitle}>Result</Text>
            <View style={styles.resultList}>
              {resultRows(result).map(([key, value]) => (
                <View key={key} style={styles.row}>
                  <Text style={styles.key}>{key}</Text>
                  <Text style={styles.colon}>:</Text>
                  <Text selectable style={styles.value}>
                    {value}
                  </Text>
                </View>
              ))}
            </View>
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FFFFFF' },
  content: {
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 26 : 56,
    paddingBottom: 40,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    color: '#111111',
    marginBottom: 20,
    letterSpacing: -0.3,
  },
  monoLabel: {
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace' }),
    fontSize: 15,
    lineHeight: 22,
    color: '#222222',
  },
  captureLabel: { marginTop: 18 },
  monoValue: {
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace' }),
    fontSize: 15,
    lineHeight: 22,
    color: '#333333',
  },
  button: {
    height: 46,
    borderRadius: 23,
    backgroundColor: '#5A54A4',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 24,
    marginBottom: 8,
  },
  buttonPressed: { opacity: 0.82 },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: '#FFFFFF', fontSize: 17, fontWeight: '600' },
  spinner: { marginTop: 12 },
  error: {
    marginTop: 14,
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#FEF3F2',
    color: '#B42318',
    fontSize: 12,
    lineHeight: 18,
  },
  resultTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111111',
    marginTop: 22,
    marginBottom: 14,
  },
  resultList: { width: '100%' },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 2,
  },
  key: {
    width: 160,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace' }),
    fontSize: 12.5,
    lineHeight: 19,
    color: '#222222',
  },
  colon: {
    width: 12,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace' }),
    fontSize: 12.5,
    lineHeight: 19,
    color: '#222222',
  },
  value: {
    flex: 1,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace' }),
    fontSize: 12.5,
    lineHeight: 19,
    color: '#333333',
  },
});
