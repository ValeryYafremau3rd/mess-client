import useContactToggle from '@/hooks/contacts/useContactToggle';
import Avatar from '@/components/avatar.component';
import ConversationRow from './conversation-row.component';
import useConfirmation from '@/hooks/useConfirmation';

export default function ChatListItem({ item }: { item: any }) {
  const confirmation = useConfirmation();
  const { text, toggleMutation } = useContactToggle().toggleContact(item.id);
  return (
    <>
      <ConversationRow
        href={{ pathname: '/contacts/[id]', params: { id: item.id } }}
        avatar={
          <Avatar userId={item.id} name={item.name} avatar={item.avatar} />
        }
        title={item.name}
        subtitle={item.lastMessage || 'Tap to start a conversation'}
        actionLabel={text}
        onAction={() => {
          if (text === 'Remove')
            confirmation.ask({
              title: 'Remove contact?',
              message: `Remove ${item.name} from your contacts? Existing messages will remain until they expire.`,
              confirmLabel: 'Remove contact',
              onConfirm: () => toggleMutation(item.id),
            });
          else toggleMutation(item.id);
        }}
      />
      {confirmation.modal}
    </>
  );
}
