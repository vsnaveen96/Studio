'use server';

import { suggestEventTitle } from '@/ai/flows/suggest-event-title';

export async function suggestTitleAction(formData: {
  eventDate?: string;
  contentDescription?: string;
}) {
  try {
    const result = await suggestEventTitle({
      eventDate: formData.eventDate,
      contentDescription: formData.contentDescription,
    });
    return { suggestion: result.suggestedTitle, error: null };
  } catch (error) {
    console.error(error);
    return { suggestion: null, error: 'Failed to suggest a title.' };
  }
}
