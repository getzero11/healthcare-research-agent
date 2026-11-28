# Healthcare Market Research Agent

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
![Node.js](https://img.shields.io/badge/node-%3E%3D20-brightgreen)
![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-blue)


AI-powered healthcare market research report generator that creates comprehensive market analysis reports with intelligent insights, market sizing, competitive analysis, and forecasts.

## Features

- 🤖 **AI-Powered Analysis**: Generate comprehensive market research reports using advanced AI
- 📊 **Visual Infographics**: Automatic generation of charts, graphs, and market data visualizations
- 📧 **Email Notifications**: Automatic email delivery when reports are complete
- ☁️ **Google Drive Integration**: Reports automatically saved to Google Drive
- 🎯 **Real-time Status**: Live updates on report generation progress
- 🌐 **Global Market Focus**: Generates reports for global healthcare markets

## Tech Stack

- **Frontend**: Next.js 14, React, TypeScript, Tailwind CSS
- **Backend**: Next.js API Routes
- **AI Processing**: n8n workflow automation with DeepSeek AI
- **PDF Generation**: Puppeteer-based PDF service
- **Storage**: Google Drive integration
- **Deployment**: Vercel

## Quick Start

### 1. Clone the Repository

```bash
git clone https://github.com/getzero11/healthcare-research-agent.git
cd healthcare-research-agent
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Environment Setup

Copy the example environment file:

```bash
cp .env.example .env
```

Update `.env` with your n8n webhook URL:

```env
N8N_WEBHOOK_URL="https://your-n8n-instance.com/webhook/healthcare-report-generator"
```

### 4. Run Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to view the application.

## Deployment

### Deploy to Vercel

1. Push your code to GitHub
2. Connect your repository to Vercel
3. Set the environment variable:
   - `N8N_WEBHOOK_URL`: Your n8n webhook endpoint
4. Deploy

### n8n Workflow Setup

The application requires an n8n workflow with:

1. **Webhook Node**: Path `healthcare-report-generator`
2. **AI Processing**: Market research analysis and report generation
3. **PDF Generation**: Convert reports to PDF format
4. **Google Drive**: Save PDFs to cloud storage
5. **Email Notification**: Send completion emails
6. **Callback**: Notify frontend when complete

See `DEPLOYMENT.md` for detailed n8n workflow configuration.

## Usage

1. **Enter Keyword**: Type any healthcare market keyword (e.g., "Digital Therapeutics", "Robotic Surgery")
2. **Generate Report**: Click "Generate Market Research Report"
3. **Monitor Progress**: Watch real-time status updates
4. **Download**: Access completed reports via Google Drive links

## API Endpoints

- `POST /api/generate-report` - Trigger report generation
- `POST /api/webhook/n8n-callback` - Receive completion notifications
- `GET /api/webhook/n8n-callback?keyword=X` - Check report status

## Testing the full flow without n8n

No live n8n instance or DeepSeek credentials are required to verify the whole
request/callback cycle. `tests/mock-n8n.js` stands in for the workflow: it accepts
the trigger, acknowledges it the way n8n does, then calls back with a finished
report — including the keyword rewrite (`diabetes` → `Global diabetes Market`) that
the real prompt performs.

```bash
# terminal 1 — stand-in for the n8n webhook
npm run mock:n8n

# terminal 2 — the app, pointed at the mock
N8N_WEBHOOK_URL=http://127.0.0.1:4999/webhook/healthcare npm start

# terminal 3 — drive it
curl -X POST localhost:3000/api/generate-report \
     -H 'Content-Type: application/json' -d '{"keyword":"diabetes"}'
curl 'localhost:3000/api/webhook/n8n-callback?keyword=diabetes'   # processing
sleep 2
curl 'localhost:3000/api/webhook/n8n-callback?keyword=diabetes'   # completed
```

The final poll returns `status: "completed"` with `pdfUrl` and `driveUrl` even
though the callback stored the rewritten key — that round trip is the behaviour
that was broken, and it is what this harness proves.

Override `MOCK_N8N_PORT` and `CALLBACK_URL` if the defaults do not fit.

## Project Structure

```
healthcare-research-agent/
├── app/
│   ├── api/
│   │   ├── generate-report/     # Report generation endpoint
│   │   └── webhook/
│   │       └── n8n-callback/    # n8n completion callback + status lookup
│   ├── globals.css              # Global styles
│   ├── layout.tsx               # App layout
│   └── page.tsx                 # Main application page
├── lib/
│   └── report-store.ts          # Shared report/status store
├── tests/
│   └── mock-n8n.js              # Stand-in webhook for local end-to-end testing
├── .env                         # Environment variables
├── .env.example                 # Environment template
├── DEPLOYMENT.md                # Deployment guide
└── README.md                    # This file
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

This project is licensed under the MIT License.

## Support

For support and questions:
- Email: getzero11@gmail.com
- Website: [iHealthcareAnalyst.com](https://www.ihealthcareanalyst.com)
