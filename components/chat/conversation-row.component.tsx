import { Href, Link } from 'expo-router';
import { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

/**
 * Render a conversation preview with either link navigation or a press handler and an optional secondary action.
 *
 * @param props - Component properties.
 * @param props.href - Optional route used when the main row is pressed.
 * @param props.onPress - Main-row action when no navigation link is supplied.
 * @param props.avatar - Rendered avatar element displayed beside the title.
 * @param props.title - Primary title displayed by the component.
 * @param props.subtitle - Supporting descriptive or preview text.
 * @param props.actionLabel - Optional text for the secondary row action.
 * @param props.onAction - Callback invoked by the secondary row action.
 * @param [props.actionDisabled=false] - Whether the secondary action is disabled.
 * @returns The accessible conversation row.
 */
export default function ConversationRow({
  href,
  onPress,
  avatar,
  title,
  subtitle,
  actionLabel,
  onAction,
  actionDisabled = false,
}: {
  href?: Href;
  onPress?: () => void;
  avatar: ReactNode;
  title: string;
  subtitle: string;
  actionLabel?: string;
  onAction?: () => void;
  actionDisabled?: boolean;
}) {
  const content = (
    <>
      <View>{avatar}</View>
      <View style={styles.details}>
        <Text style={styles.name} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.preview} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
    </>
  );
  return (
    <>
      <View style={styles.row}>
        {href ? (
          <Link asChild href={href}>
            <Pressable style={styles.link}>{content}</Pressable>
          </Link>
        ) : (
          <Pressable style={styles.link} onPress={onPress} disabled={!onPress}>
            {content}
          </Pressable>
        )}
        <View style={{ gap: 8, alignItems: 'flex-end' }}>
          {actionLabel ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${actionLabel} ${title}`}
              disabled={actionDisabled || !onAction}
              onPress={onAction}
              style={[styles.action, actionDisabled && { opacity: 0.5 }]}
            >
              <Text style={styles.actionText}>{actionLabel}</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </>
  );
}
const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingVertical: 18,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f3f8',
  },
  link: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14 },
  details: { flex: 1 },
  name: { fontSize: 16, fontWeight: '600', color: '#172b4d' },
  preview: { fontSize: 13, color: '#8492a6', marginTop: 5 },
  action: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    marginLeft: 10,
  },
  actionText: { fontSize: 12, fontWeight: '600', color: '#64748b' },
});
