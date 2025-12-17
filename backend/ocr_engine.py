import google.generativeai as genai
import PIL.Image
import os
import json
import pandas as pd
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Configure Gemini
api_key = os.getenv("GEMINI_API_KEY")
if not api_key:
    # Fallback/Prompt for development if .env not set
    print("WARNING: GEMINI_API_KEY not found in .env file. Please set it.")

def extract_invoice_data(image_path):
    """
    Extracts structured data from an invoice image using Google Gemini 1.5 Flash.
    """
    if not api_key or api_key == "YOUR_API_KEY_HERE":
        return {
            "error": "Missing API Key. Please configure GEMINI_API_KEY in backend/.env",
            "invoice_number": "ERROR",
            "vendor_name": "Config Required"
        }

    try:
        genai.configure(api_key=api_key)
        img = PIL.Image.open(image_path)

        prompt = """
        You are an expert invoice extractor. Analyze this image and extract ALL relevant information into a clean, structured JSON format.
        Do not restrict yourself to a specific schema; extract whatever fields are present (Invoice Number, Date, Vendor, Customer, Line Items, Totals, Taxes, Payment Terms, etc.).
        
        Guidance:
        - Use snake_case for keys (e.g., invoice_number, total_amount).
        - For line items, create an array called "items".
        - If a value is not found, do not include the key in the JSON at all (do not return null).
        - Ensure numerical values are numbers, not strings.
        
        Return ONLY the JSON.
        """

        # Try multiple model names in case of version/region differences
        # Prioritize models confirmed to exist for this user
        model_names = [
            'gemini-2.5-flash', 
            'gemini-flash-latest', 
            'gemini-2.0-flash-exp',
            'gemini-1.5-flash'
        ]
        response = None
        last_error = None

        for m_name in model_names:
            # ... (loop logic remains effectively same, just context here)
            try:
                print(f"Trying model: {m_name}")
                model = genai.GenerativeModel(m_name)
                response = model.generate_content([prompt, img])
                break # Success
            except Exception as e:
                print(f"Model {m_name} failed: {e}")
                last_error = e
        
        if not response:
            # ...
            raise last_error

        # Clean response text (sometimes models wrap in ```json ... ```)
        text = response.text.replace("```json", "").replace("```", "").strip()
        
        data = json.loads(text)
        
        return data

    except Exception as e:
        import traceback
        traceback.print_exc()
        return {
            "error": f"LLM Extraction failed: {str(e)}", 
            "raw_text": str(e)
        }

def generate_csv(data_dict):
    """
    Converts the extracted dictionary to a CSV file.
    Flattens items if present.
    """
    output_dir = "outputs"
    os.makedirs(output_dir, exist_ok=True)
    csv_path = os.path.join(output_dir, "invoice.csv")

    # If there are items, we might want to create a row per item
    rows = []
    
    # Base info
    base_info = {k: v for k, v in data_dict.items() if k != 'items' and k != 'raw_text'}
    
    if data_dict.get('items') and isinstance(data_dict['items'], list):
        for item in data_dict['items']:
            row = base_info.copy()
            row.update(item)
            rows.append(row)
    else:
        rows.append(base_info)

    df = pd.DataFrame(rows)
    df.to_csv(csv_path, index=False)
    return csv_path
