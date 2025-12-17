import google.generativeai as genai
import os
from dotenv import load_dotenv

# Load .env
load_dotenv()
api_key = os.getenv("GEMINI_API_KEY")

if not api_key:
    print("❌ Error: GEMINI_API_KEY not found in .env")
    exit(1)

print(f"🔑 API Key found: {api_key[:5]}...{api_key[-5:]}")

genai.configure(api_key=api_key)

print("\n📡 Fetching available models...")
try:
    models = list(genai.list_models())
    if not models:
        print("⚠️ No models found. Check if the Generative AI API is enabled for this key.")
        print("Visit: https://console.cloud.google.com/apis/library/generativelanguage.googleapis.com")
    
    found_flash = False
    for m in models:
        print(f" - {m.name} (Methods: {m.supported_generation_methods})")
        if 'flash' in m.name and 'generateContent' in m.supported_generation_methods:
            found_flash = True
            
    print("\n--------------------------------")
    if found_flash:
        print("✅ SUCCESS: 'flash' model found. You can use it.")
    else:
        print("❌ ERROR: No 'flash' model found suitable for generation.")
        
except Exception as e:
    print(f"❌ Error listing models: {e}")
