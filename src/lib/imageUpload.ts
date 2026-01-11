import { supabase } from './supabase';

/**
 * Upload a product image to Supabase Storage
 * @param file - The image file to upload
 * @param lineItemId - The ID of the line item this image belongs to
 * @returns The public URL of the uploaded image, or null if upload failed
 */
export async function uploadProductImage(file: File, lineItemId: string): Promise<string | null> {
  const fileExt = file.name.split('.').pop()?.toLowerCase() || 'jpg';
  const fileName = `${lineItemId}-product-${Date.now()}.${fileExt}`;
  const filePath = `line-items/${fileName}`;

  const { error: uploadError } = await supabase.storage
    .from('product-images')
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: false,
    });

  if (uploadError) {
    console.error('Product image upload error:', uploadError);
    return null;
  }

  const { data } = supabase.storage
    .from('product-images')
    .getPublicUrl(filePath);

  return data.publicUrl;
}

/**
 * Upload a fabric/finish image to Supabase Storage
 * @param file - The image file to upload
 * @param lineItemId - The ID of the line item this image belongs to
 * @returns The public URL of the uploaded image, or null if upload failed
 */
export async function uploadFabricImage(file: File, lineItemId: string): Promise<string | null> {
  const fileExt = file.name.split('.').pop()?.toLowerCase() || 'jpg';
  const fileName = `${lineItemId}-fabric-${Date.now()}.${fileExt}`;
  const filePath = `line-items/${fileName}`;

  const { error: uploadError } = await supabase.storage
    .from('product-images')
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: false,
    });

  if (uploadError) {
    console.error('Fabric image upload error:', uploadError);
    return null;
  }

  const { data } = supabase.storage
    .from('product-images')
    .getPublicUrl(filePath);

  return data.publicUrl;
}

/**
 * Delete an image from Supabase Storage
 * @param imageUrl - The public URL of the image to delete
 * @returns true if deletion was successful, false otherwise
 */
export async function deleteImage(imageUrl: string): Promise<boolean> {
  // Extract the file path from the public URL
  const match = imageUrl.match(/product-images\/(.+)$/);
  if (!match) {
    console.error('Invalid image URL format:', imageUrl);
    return false;
  }

  const filePath = match[1];

  const { error } = await supabase.storage
    .from('product-images')
    .remove([filePath]);

  if (error) {
    console.error('Image deletion error:', error);
    return false;
  }

  return true;
}

/**
 * Upload an image from a URL (for migrating existing images)
 * @param url - The source URL of the image
 * @param lineItemId - The ID of the line item
 * @param type - 'product' or 'fabric'
 * @returns The new public URL, or null if upload failed
 */
export async function uploadImageFromUrl(
  url: string,
  lineItemId: string,
  type: 'product' | 'fabric'
): Promise<string | null> {
  try {
    // Fetch the image
    const response = await fetch(url);
    if (!response.ok) {
      console.error('Failed to fetch image from URL:', url);
      return null;
    }

    const blob = await response.blob();
    const contentType = response.headers.get('content-type') || 'image/jpeg';
    const ext = contentType.split('/')[1] || 'jpg';

    const file = new File([blob], `image.${ext}`, { type: contentType });

    if (type === 'product') {
      return uploadProductImage(file, lineItemId);
    } else {
      return uploadFabricImage(file, lineItemId);
    }
  } catch (error) {
    console.error('Error uploading image from URL:', error);
    return null;
  }
}
