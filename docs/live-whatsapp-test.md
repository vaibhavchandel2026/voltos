# Live WhatsApp Test

## 1. Prepare env
Copy `.env.example` to `.env` and fill:

- `VOLTOS_ADMIN_EMAIL`
- `VOLTOS_ADMIN_PASSWORD`
- `WHATSAPP_ACCESS_TOKEN`
- `WHATSAPP_PHONE_NUMBER_ID`
- `WHATSAPP_VERIFY_TOKEN`
- optional `WHATSAPP_API_VERSION`
- optional `WHATSAPP_TEST_TO`

`WHATSAPP_TEST_TO` should be a WhatsApp-enabled number in international format, for example `9198XXXXXXXX`.

## 2. Build
```powershell
cmd /c npm run build
```

## 3. Start backend
```powershell
cmd /c npm run start:server
```

## 4. Run automated live test
```powershell
$env:WHATSAPP_ACCESS_TOKEN="..."
$env:WHATSAPP_PHONE_NUMBER_ID="..."
$env:WHATSAPP_VERIFY_TOKEN="..."
$env:WHATSAPP_TEST_TO="9198XXXXXXXX"
node live-whatsapp-test.js
```

Checks:
- backend health
- webhook verification
- Meta credential validity
- real outbound send if `WHATSAPP_TEST_TO` is set

## 5. Manual inbound text simulation
```powershell
$body = @{
  phoneNumber = "919999999999"
  technicianName = "Live Test Tech"
  messageType = "text"
  body = "iPhone 11 Pro 0.020 nand boot loop"
} | ConvertTo-Json

Invoke-RestMethod -Uri "http://127.0.0.1:3001/webhook" -Method Post -ContentType "application/json" -Body $body
```

## 6. Manual media fallback test
```powershell
$body = @{
  phoneNumber = "919999999999"
  technicianName = "Live Test Tech"
  messageType = "image"
  body = "panic screenshot"
  mediaId = "replace-with-real-meta-media-id"
} | ConvertTo-Json

Invoke-RestMethod -Uri "http://127.0.0.1:3001/webhook" -Method Post -ContentType "application/json" -Body $body
```

Expected:
- if media fetch/OCR works, extracted text joins diagnosis input
- if it fails, case is still stored and fallback reply is generated
- no crash

## 7. PM2
```powershell
cmd /c npm run pm2:start
cmd /c npm run pm2:restart
```

## 8. Pass criteria
- health stable
- webhook verify passes
- real send succeeds
- inbound text generates reply
- media path does not crash
- chats persist after restart
