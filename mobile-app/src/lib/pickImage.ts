import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import type { UploadFile } from './api';

/** A picture from the phone's library, or null when none was chosen. */
export async function pickImage(): Promise<ImagePicker.ImagePickerAsset | null> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: 'images', quality: 1 });
  return result.canceled ? null : (result.assets[0] ?? null);
}

/** Shrinks a phone photo to a JPEG of at most `maxSide` px, so uploads stay small. 1600 keeps every digit of a slip readable. */
export async function shrinkImage(asset: ImagePicker.ImagePickerAsset, name = 'photo.jpg', maxSide = 1600): Promise<UploadFile> {
  try {
    const context = ImageManipulator.manipulate(asset.uri);
    if (Math.max(asset.width, asset.height) > maxSide) context.resize(asset.width >= asset.height ? { width: maxSide } : { height: maxSide });
    const image = await context.renderAsync();
    const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.85 });
    return { uri: saved.uri, name, type: 'image/jpeg' };
  } catch {
    // Couldn't re-encode (unusual format): send the original and let the backend decide.
    return { uri: asset.uri, name: asset.fileName ?? name, type: asset.mimeType ?? 'image/jpeg' };
  }
}
