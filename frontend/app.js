const fileInput = document.getElementById('file-input');
const uploadContent = document.getElementById('upload-content');
const previewContent = document.getElementById('preview-content');
const imagePreview = document.getElementById('image-preview');
const filenameDisplay = document.getElementById('filename-display');
const removeFileBtn = document.getElementById('remove-file-btn');
const extractBtn = document.getElementById('extract-btn');
const loadingSpinner = document.getElementById('loading-spinner');
const resultsSection = document.getElementById('results-section');
const downloadCsvBtn = document.getElementById('download-csv-btn');

let currentFile = null;
let currentData = null;

// File Selection Handler
fileInput.addEventListener('change', function (e) {
    if (this.files && this.files[0]) {
        handleFileSelect(this.files[0]);
    }
});

function handleFileSelect(file) {
    currentFile = file;

    // Show Preview
    const reader = new FileReader();
    reader.onload = function (e) {
        imagePreview.src = e.target.result;
        filenameDisplay.textContent = file.name;

        uploadContent.classList.add('hidden');
        previewContent.classList.remove('hidden');
        extractBtn.classList.remove('hidden');
    }
    reader.readAsDataURL(file);
}

// Remove File Handler
removeFileBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation(); // Prevent re-triggering file input
    currentFile = null;
    currentData = null;
    fileInput.value = '';

    previewContent.classList.add('hidden');
    uploadContent.classList.remove('hidden');
    extractBtn.classList.add('hidden');
    resultsSection.classList.add('hidden');
});

// Extract Button Handler
extractBtn.addEventListener('click', async () => {
    if (!currentFile) return;

    // UI Loading State
    extractBtn.classList.add('hidden');
    loadingSpinner.classList.remove('hidden');
    resultsSection.classList.add('hidden');

    const formData = new FormData();
    formData.append('file', currentFile);

    try {
        const response = await fetch('/api/extract', {
            method: 'POST',
            body: formData
        });

        if (!response.ok) {
            throw new Error(`Error: ${response.statusText}`);
        }

        const data = await response.json();
        currentData = data;

        displayResults(data);

    } catch (error) {
        console.error('Extraction failed:', error);
        alert('Failed to extract invoice data. Please try again.');
        extractBtn.classList.remove('hidden');
    } finally {
        loadingSpinner.classList.add('hidden');
    }
});

function displayResults(data) {
    const tbody = document.getElementById('results-body');
    tbody.innerHTML = ''; // Clear previous results

    // Recursive function to parse and display data
    function renderRows(obj, prefix = '') {
        for (const [key, value] of Object.entries(obj)) {
            if (value === null || value === undefined) continue; // Skip nulls
            if (key === 'raw_text') continue; // Skip raw_text if it somehow persists

            // Format Key: snake_case to Title Case
            const label = key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());

            if (Array.isArray(value)) {
                // Handle Arrays (like items) - Simplified for now
                if (value.length > 0) {
                    // Add a header row for the array
                    const headerRow = document.createElement('tr');
                    headerRow.className = "bg-indigo-50";
                    headerRow.innerHTML = `
                        <td class="px-6 py-3 font-bold text-indigo-700 uppercase tracking-wider" colspan="2">${label}</td>
                    `;
                    tbody.appendChild(headerRow);

                    // Render each item
                    value.forEach((item, index) => {
                        if (typeof item === 'object') {
                            // Render object items with indentation visual
                            Object.entries(item).forEach(([subKey, subVal]) => {
                                const subLabel = subKey.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
                                const row = document.createElement('tr');
                                row.className = "hover:bg-gray-50 border-b border-gray-100";
                                row.innerHTML = `
                                    <td class="px-6 py-2 pl-12 text-sm text-gray-600 w-1/3">${subLabel} (Item ${index + 1})</td>
                                    <td class="px-6 py-2 text-sm text-gray-800">${subVal}</td>
                                `;
                                tbody.appendChild(row);
                            });
                        } else {
                            // Simple array value
                            const row = document.createElement('tr');
                            row.innerHTML = `<td class="px-6 py-2 pl-12" colspan="2">${item}</td>`;
                            tbody.appendChild(row);
                        }
                    });
                }
            } else if (typeof value === 'object') {
                // Nested Object - Recursion
                renderRows(value, label);
            } else {
                // Standard Key-Value
                const row = document.createElement('tr');
                row.className = "hover:bg-gray-50 border-b border-gray-200";

                // Highlight Total Amount
                const isTotal = key.toLowerCase().includes('total');
                const valueClass = isTotal ? 'font-bold text-lg text-indigo-700' : 'text-gray-700';

                row.innerHTML = `
                    <td class="px-6 py-4 whitespace-nowrap font-medium text-gray-900 bg-gray-50 w-1/3">${label}</td>
                    <td class="px-6 py-4 ${valueClass}">${value}</td>
                `;
                tbody.appendChild(row);
            }
        }
    }

    renderRows(data);

    resultsSection.classList.remove('hidden');
    resultsSection.scrollIntoView({ behavior: 'smooth' });
}

// Download CSV Handler
downloadCsvBtn.addEventListener('click', async () => {
    if (!currentData) return;

    try {
        const response = await fetch('/api/download-csv', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(currentData)
        });

        if (!response.ok) throw new Error('Download failed');

        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `invoice_${currentData.invoice_number || 'extract'}.csv`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        a.remove();

    } catch (error) {
        console.error('Download error:', error);
        alert('Failed to download CSV.');
    }
});
