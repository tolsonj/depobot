# n8n Workflow Import Troubleshooting Guide

## Overview
This document provides a comprehensive guide to troubleshooting n8n workflow import issues encountered in the DepoBot project. It includes detailed problem descriptions, root cause analysis, and step-by-step solutions.

## Issue Summary
**Problem**: Workflow import script failing with "Cannot POST /rest/workflows/import" error
**Status**: ✅ RESOLVED
**Date**: August 21, 2025

## Error Timeline and Resolution

### 1. Initial Error: "Cannot POST /rest/workflows/import"

#### **Symptoms**
```bash
✗ Failed to import 'Automated Follow-up Workflow'
Response: <!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Error</title>
</head>
<body>
<pre>Cannot POST /rest/workflows/import</pre>
</body>
</html>
```

#### **Root Cause**
- **Wrong API Endpoint**: Script was using `/rest/workflows/import` instead of the correct n8n API endpoint
- **API Version Mismatch**: n8n uses `/api/v1/workflows` for the REST API

#### **Solution**
Updated the API endpoint in `scripts/import-workflows.sh`:
```bash
# Before (incorrect)
N8N_API_ENDPOINT="$N8N_URL/rest/workflows"

# After (correct)
N8N_API_ENDPOINT="$N8N_URL/api/v1/workflows"
```

---

### 2. Authentication Error: "'X-N8N-API-KEY' header required"

#### **Symptoms**
```bash
✗ Failed to import 'Automated Follow-up Workflow'
Response: {"message":"'X-N8N-API-KEY' header required"}
```

#### **Root Cause**
- **Missing API Key**: The script expected an `.env` file with `N8N_API_KEY` but couldn't find it
- **Incorrect Header Construction**: curl headers were being constructed with variable expansion issues

#### **Solution**
1. **Verified `.env` file exists** with proper `N8N_API_KEY`
2. **Fixed curl header syntax** in the import function:

```bash
# Before (problematic variable expansion)
local headers="-H 'Content-Type: application/json'"
if [ ! -z "$N8N_API_KEY" ]; then
  headers="$headers -H 'X-N8N-API-KEY: $N8N_API_KEY'"
fi
local response=$(curl -s -X POST "$N8N_API_ENDPOINT" $headers -d @"$file_path" 2>&1)

# After (direct header specification)
if [ ! -z "$N8N_API_KEY" ]; then
  local response=$(curl -s -X POST "$N8N_API_ENDPOINT" \
    -H "Content-Type: application/json" \
    -H "X-N8N-API-KEY: $N8N_API_KEY" \
    -d @"$file_path" 2>&1)
else
  local response=$(curl -s -X POST "$N8N_API_ENDPOINT" \
    -H "Content-Type: application/json" \
    -d @"$file_path" 2>&1)
fi
```

---

### 3. JSON Schema Error: "request/body must NOT have additional properties"

#### **Symptoms**
```bash
✗ Failed to import 'Automated Follow-up Workflow'
Response: {"message":"request/body must NOT have additional properties"}
```

#### **Root Cause**
- **Invalid JSON Properties**: Workflow JSON files contained read-only properties that n8n API rejects
- **Schema Validation**: n8n API strictly validates the request body and rejects additional properties

#### **Properties Analysis**
Workflow JSON files contained these properties:
```json
{
  "name": "...",           // ✅ Required
  "nodes": [...],          // ✅ Required  
  "connections": {...},    // ✅ Required
  "settings": {...},       // ✅ Required
  "pinData": {...},        // ❌ Additional (causes error)
  "staticData": null,      // ❌ Additional (causes error)
  "tags": [...],           // ❌ Additional (causes error)
  "triggerCount": 0,       // ❌ Additional (causes error)
  "updatedAt": "...",      // ❌ Additional (causes error)
  "versionId": "..."       // ❌ Additional (causes error)
}
```

#### **Solution**
Added JSON cleaning step to keep only required properties:
```bash
# Clean the JSON by removing read-only properties and keeping only required fields
local cleaned_json=$(jq '{name, nodes, connections, settings}' "$file_path")

# Use cleaned JSON in the API call
local response=$(curl -s -X POST "$N8N_API_ENDPOINT" \
  -H "Content-Type: application/json" \
  -H "X-N8N-API-KEY: $N8N_API_KEY" \
  -d "$cleaned_json" 2>&1)
```

---

### 4. Additional Schema Error: "request/body/active is read-only"

#### **Symptoms**
```bash
Response: {"message":"request/body/active is read-only"}
```

#### **Root Cause**
- **Read-only Property**: The `active` property cannot be set during workflow creation
- **API Design**: n8n sets `active: false` by default for new workflows

#### **Solution**
The JSON cleaning step (solution #3) automatically resolved this by excluding the `active` property.

---

## Final Working Configuration

### **API Endpoint**
```bash
N8N_API_ENDPOINT="http://localhost:5678/api/v1/workflows"
```

### **Required JSON Structure**
```json
{
  "name": "Workflow Name",
  "nodes": [...],
  "connections": {...},
  "settings": {...}
}
```

### **Authentication**
```bash
# Headers for authenticated requests
-H "Content-Type: application/json"
-H "X-N8N-API-KEY: your-jwt-token-here"
```

## Environment Setup

### **Required .env Variables**
```bash
# n8n API Authentication
N8N_API_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...

# n8n Configuration
N8N_HOST=localhost
N8N_PROTOCOL=http
N8N_PORT=5678
```

### **Getting an API Key**
1. Open http://localhost:5678 in your browser
2. Log in to n8n
3. Go to **Settings > n8n API**
4. Click **Create an API key**
5. Copy the generated JWT token to your `.env` file

## Testing and Validation

### **Test API Connection**
```bash
# Test authentication
curl -s -X GET "http://localhost:5678/api/v1/workflows" \
  -H "X-N8N-API-KEY: $N8N_API_KEY" | jq .

# Expected response
{"data":[],"nextCursor":null}
```

### **Test Workflow Import**
```bash
# Test with minimal workflow
curl -s -X POST "http://localhost:5678/api/v1/workflows" \
  -H "Content-Type: application/json" \
  -H "X-N8N-API-KEY: $N8N_API_KEY" \
  -d '{"name":"Test","nodes":[],"connections":{},"settings":{}}' | jq .
```

## Success Metrics

### **Final Import Results**
- ✅ **7/7 workflows imported successfully**
- ✅ **0 failed imports**
- ✅ **All workflows accessible in n8n UI**

### **Imported Workflows**
1. Automated Follow-up Workflow (ID: SHAb00HP53YzgBML)
2. Case Archival Workflow (ID: HpfoXxLlodvqHKJ0)
3. Deposition Request Initiation (ID: yWKDX36iAd0WywY3)
4. Final Agreement Confirmation Workflow (ID: OfGtkJHa8f1EjZYJ)
5. Participant Identification Workflow (ID: K6vRrezE4UjbzL1i)
6. Progress Synthesis and Update Workflow (ID: 2BJwzICfxrRGiMeg)
7. Scheduling Ledger Update Workflow (ID: rP2kNcVbG6xSBHrY)

## Common Troubleshooting Steps

### **1. Verify n8n is Running**
```bash
curl -s -o /dev/null -w "%{http_code}" "http://localhost:5678/health"
# Should return: 200
```

### **2. Check API Key Validity**
```bash
source .env
echo "API Key length: ${#N8N_API_KEY}"
# Should return a reasonable length (e.g., 200+ characters for JWT)
```

### **3. Validate JSON Files**
```bash
jq empty n8n-workflows/your-workflow.json
# Should return no output if valid JSON
```

### **4. Test API Endpoint**
```bash
curl -s "http://localhost:5678/api/v1/workflows" \
  -H "X-N8N-API-KEY: $N8N_API_KEY" | head -10
# Should return JSON response, not HTML error
```

## Prevention Guidelines

### **For Future Workflow Exports**
1. **Export workflows using n8n UI** to ensure proper format
2. **Remove read-only properties** before version control
3. **Test import on clean n8n instance** before deployment

### **For Script Maintenance**
1. **Use direct curl header syntax** instead of variable expansion
2. **Always clean JSON** before API calls
3. **Implement proper error handling** with detailed error messages
4. **Test with minimal examples** before full workflow import

## Related Documentation
- [n8n API Documentation](https://docs.n8n.io/api/)
- [n8n Workflow Export/Import Guide](https://docs.n8n.io/workflows/export-import/)
- [DepoBot Workflow Setup Guide](./workflow-setup-guide.md)

---

**Document Version**: 1.0  
**Last Updated**: August 21, 2025  
**Author**: AI Assistant  
**Status**: Complete
