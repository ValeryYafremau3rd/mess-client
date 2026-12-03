import { useState } from 'react';
import { Text, View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Group, removeGroupMember } from '@/api/groups';
import Avatar from '@/components/avatar.component';
import ConversationRow from '@/components/chat/conversation-row.component';
import useConfirmation from '@/hooks/useConfirmation';

/**
 * List group members and expose confirmed member removal to the group owner.
 *
 * @param props - Component properties.
 * @param props.group - Current private-group profile and active member snapshot.
 * @returns The member list with eligible management actions.
 */
export default function GroupMembers({ group }: { group: Group }) {
  const confirmation = useConfirmation();
  const queryClient = useQueryClient();
  const [error, setError] = useState('');

  const remove = useMutation({
    mutationFn: (id: string) => removeGroupMember(group.id, id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['group', group.id] });
      void queryClient.invalidateQueries({ queryKey: ['groups'] });
    },
    onError: () => setError('Member could not be removed. Please try again.'),
  });

  return (
    <View>
      <Text
        style={{
          color: '#172b4d',
          fontSize: 16,
          fontWeight: '600',
          paddingVertical: 12,
        }}
      >
        Members ({group.members.length})
      </Text>
      {error ? (
        <Text
          accessibilityRole="alert"
          style={{ color: '#b91c1c', paddingVertical: 8 }}
        >
          {error}
        </Text>
      ) : null}
      {group.members.map((member) => (
        <ConversationRow
          key={member.id}
          title={member.name}
          subtitle={member.id === group.ownerId ? 'Owner' : 'Group member'}
          avatar={<Avatar userId={member.id} name={member.name} size={40} />}
          actionLabel={member.id === group.ownerId ? 'Owner' : 'Remove'}
          actionDisabled={member.id === group.ownerId || remove.isPending}
          onAction={() =>
            confirmation.ask({
              title: 'Remove member?',
              message: `Remove ${member.name} from ${group.name}? They will need to be added again to rejoin.`,
              confirmLabel: 'Remove member',
              onConfirm: () => {
                setError('');
                return remove.mutateAsync(member.id);
              },
            })
          }
        />
      ))}
      {confirmation.modal}
    </View>
  );
}
