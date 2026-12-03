import { QUERY_KEYS } from '@/api/query-keys.constants';
import { addContact, removeContact } from '@/api/rest/users.api';
import { CONTACT } from '@/types/types';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import useContacts from './useContacts';

export default function useContactToggle() {
  const queryClient = useQueryClient();

  const { data: myContacts = [] } = useContacts();

  const removeMutation = useMutation({
    mutationFn: removeContact,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.REST.CONTACTS] });
    },
  });

  const addMutation = useMutation({
    mutationFn: addContact,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.REST.CONTACTS] });
    },
  });

  return {
    toggleContact: function (id: number) {
      if (
        myContacts.find((contact: CONTACT) => String(contact.id) === String(id))
      ) {
        return {
          text: 'Remove',
          toggleMutation: removeMutation.mutateAsync,
        };
      }
      return {
        text: 'Add',
        toggleMutation: addMutation.mutate,
      };
    },
  };
}
