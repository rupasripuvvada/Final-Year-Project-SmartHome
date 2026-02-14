import Tesseract from 'tesseract.js';
import ollama from 'ollama';

/**
 * 1. EXPIRY PREDICTION: Uses Llama 3 to predict shelf life.
 */
export const fixInventoryExpiry = async (inventory: any[]) => {
  try {
    const itemsText = inventory.map(i => `${i.name} (${i.category})`).join(', ');
    const response = await ollama.chat({
      model: 'llama3',
      messages: [{ 
        role: 'user', 
        content: `Predict expiry dates (YYYY-MM-DD) for these kitchen items: ${itemsText}. Return only valid JSON array: [{"id": "string", "expiryDate": "YYYY-MM-DD"}]` 
      }],
      format: 'json'
    });
    
    const parsed = JSON.parse(response.message.content);
    return inventory.map(item => {
      const update = parsed.find((p: any) => p.id === item.id);
      return update ? { ...item, expiryDate: update.expiryDate } : item;
    });
  } catch (error) {
    console.error("Local AI Expiry Error:", error);
    return inventory;
  }
};

/**
 * 2. RECIPE GENERATION: Provides personalized meal ideas.
 */
export const getLocalAiRecipe = async (ingredients: string[]) => {
  try {
    const response = await ollama.chat({
      model: 'llama3',
      messages: [{ 
        role: 'user', 
        content: `Suggest a single, detailed recipe using these ingredients: ${ingredients.join(', ')}. Provide steps and prep time.` 
      }],
    });
    return response.message.content;
  } catch (error) {
    return "Local AI is currently offline. Please check Ollama.";
  }
};

/**
 * 3. RECEIPT STRUCTURING: Turns raw OCR text into data.
 */
export const parseReceiptWithOllama = async (rawText: string) => {
  try {
    const response = await ollama.chat({
      model: 'llama3',
      messages: [{ 
        role: 'user', 
        content: `Extract items from this receipt text: "${rawText}". Return JSON array: [{"name": "string", "quantity": number, "category": "string", "expiryDate": "YYYY-MM-DD"}]` 
      }],
      format: 'json'
    });
    return JSON.parse(response.message.content);
  } catch (error) {
    return [];
  }
};

/**
 * 4. VISION HELPER: Browser-side OCR.
 */
export const scanLocally = async (file: File) => {
  const { data: { text } } = await Tesseract.recognize(file, 'eng');
  return text;
};