import {
  createUser,
  deleteUser,
  updateUser,
  uploadAvatar,
  removeAvatar,
} from '@/api/rest/users.api';
import useAuthStore from '@/store/account.store';
import { useMessageStore } from '@/store/message.strore';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import * as ImagePicker from 'expo-image-picker';

/**
 * Manage account lifecycle, profile mutations and photo selection independently of screen layout.
 * @returns Account state and mutation controls consumed by the account view.
 */
export default function useAccountProfile() {
  const queryClient = useQueryClient();
  const { setToken, setUser, deleteAccount, token, account } = useAuthStore();
  const deleteChats = useMessageStore((state) => state.deleteAll);
  const [photoError, setPhotoError] = useState('');
  const [picking, setPicking] = useState(false);
  /**
   * Replace the local profile after an avatar change and invalidate cached profile data.
   *
   * @param user - Updated account profile returned by the avatar endpoint.
   * @returns No value; updates the associated state or resources.
   */
  const photoSaved = (user: any) => {
    setUser(user);
    queryClient.invalidateQueries();
  };
  const uploadPhoto = useMutation({
    mutationFn: uploadAvatar,
    onSuccess: photoSaved,
  });
  const deletePhoto = useMutation({
    mutationFn: removeAvatar,
    onSuccess: photoSaved,
  });
  const photoBusy = picking || uploadPhoto.isPending || deletePhoto.isPending;

  /**
   * Choose a cropped account photo, enforce the client byte limit and upload it while displaying recoverable errors.
   *
   * @returns A promise that resolves after the operation completes.
   */
  const choosePhoto = async () => {
    setPhotoError('');
    setPicking(true);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      if ((asset.fileSize || 0) > 1024 * 1024) {
        setPhotoError('Choose an image smaller than 1 MB.');
        return;
      }
      await uploadPhoto.mutateAsync(asset);
    } catch (error: any) {
      setPhotoError(
        error.response?.data?.message ||
          'Photo could not be uploaded. Choose a JPEG, PNG or WebP image and try again.',
      );
    } finally {
      setPicking(false);
    }
  };

  const rename = useMutation({
    mutationFn: updateUser,
    onSuccess: (user) => {
      setUser(user);
      queryClient.invalidateQueries();
    },
  });

  const createAccount = useMutation({
    mutationFn: createUser,
    onSuccess: (data) => {
      queryClient.clear();
      setUser(data.user);
      setToken(data.access_token);
    },
  });

  const removeAccount = useMutation({
    mutationFn: deleteUser,
    onSuccess: () => {
      deleteAccount();
      deleteChats();
      queryClient.clear();
    },
  });

  const busy =
    createAccount.isPending ||
    removeAccount.isPending ||
    rename.isPending ||
    photoBusy;

  const error = createAccount.error || removeAccount.error;

  return {
    token,
    account,
    busy,
    error,
    photoBusy,
    photoError,
    choosePhoto,
    setPhotoError,
    deletePhoto,
    rename,
    createAccount,
    removeAccount,
  };
}
