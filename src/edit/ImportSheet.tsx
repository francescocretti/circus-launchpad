// Conferma di importazione di un set aperto da un'altra app (spec §10.3, D-38). Compare in PLAY e in EDIT, sopra a
// qualunque altra finestra; finché non si tocca IMPORT non cambia niente e l'audio continua.
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { IncomingSet } from '../model/useIncomingSet';
import { colors, fonts } from '../theme';

interface Props {
  incoming: IncomingSet | null;
  onConfirm: () => void;
  onDismiss: () => void;
}

export function ImportSheet({ incoming, onConfirm, onDismiss }: Props) {
  if (!incoming) return null;
  const importing = incoming.phase === 'importing';
  const close = importing ? () => {} : onDismiss;
  return (
    <Modal transparent animationType="fade" onRequestClose={close} supportedOrientations={['landscape']}>
      {/* Toccare fuori non chiude: la finestra può comparire da sola e un tocco perso annullerebbe l'importazione. */}
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <Text style={styles.title}>{incoming.phase === 'error' ? "CAN'T IMPORT" : 'IMPORT SET'}</Text>
          <ScrollView contentContainerStyle={{ gap: 8 }}>
            {incoming.phase === 'opening' && <Text style={styles.detail}>OPENING…</Text>}
            {incoming.phase === 'error' && (
              <>
                {incoming.fileName && <Text style={styles.strong}>{incoming.fileName}</Text>}
                <Text style={styles.detail}>{incoming.message}</Text>
              </>
            )}
            {(incoming.phase === 'ready' || importing) && <Preview {...incoming.preview} />}
          </ScrollView>
          <View style={styles.footer}>
            {importing && <Text style={[styles.detail, { color: colors.edit }]}>IMPORTING…</Text>}
            <View style={{ flex: 1 }} />
            <Pressable onPress={close} disabled={importing} style={[styles.btn, importing && styles.off]}>
              <Text style={styles.btnText}>{incoming.phase === 'error' ? 'CLOSE' : 'CANCEL'}</Text>
            </Pressable>
            {(incoming.phase === 'ready' || importing) && (
              <Pressable onPress={onConfirm} disabled={importing} style={[styles.btn, styles.primary, importing && styles.off]}>
                <Text style={[styles.btnText, { color: colors.ink }]}>IMPORT</Text>
              </Pressable>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

function Preview({ name, importedAs, pads, mb }: { name: string; importedAs: string; pads: number; mb: number }) {
  return (
    <>
      <View style={styles.head}>
        <Text style={styles.name} numberOfLines={1}>{name}</Text>
        <Text style={styles.detail}>
          {pads} {pads === 1 ? 'pad' : 'pads'} · {Math.round(mb)} MB
        </Text>
      </View>
      {importedAs !== name && (
        <Text style={[styles.detail, { color: colors.edit }]}>
          You already have a set with this name: this one will be called “{importedAs}”.
        </Text>
      )}
      <Text style={styles.detail}>
        It becomes the active set and anything playing stops. Your other sets are not changed.
      </Text>
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center' },
  sheet: {
    width: 560,
    maxWidth: '94%',
    maxHeight: '94%',
    backgroundColor: colors.chassis,
    borderWidth: 2,
    borderColor: colors.edit,
    borderRadius: 8,
    padding: 14,
    gap: 12,
  },
  title: { fontFamily: fonts.label, fontSize: 22, letterSpacing: 2, color: colors.text },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { flex: 1, fontFamily: fonts.label, fontSize: 26, letterSpacing: 0.8, color: colors.text },
  strong: { fontFamily: fonts.monoBold, fontSize: 11, color: colors.text },
  detail: { fontFamily: fonts.mono, fontSize: 11, lineHeight: 16, color: colors.textMuted },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  btn: { borderWidth: 1, borderColor: '#5a534c', borderRadius: 4, paddingHorizontal: 16, height: 36, justifyContent: 'center' },
  primary: { backgroundColor: colors.text, borderColor: colors.text },
  off: { opacity: 0.35 },
  btnText: { fontFamily: fonts.monoBold, fontSize: 11, letterSpacing: 1, color: colors.text },
});
