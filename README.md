<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/be424113-5c30-43ce-b6e1-7605c2fa233d

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## AI providers

Gemini, DeepSeek, OpenCode Go, Groq and OpenRouter all accept a personal API key
entered in **Cài đặt** (stored in the browser and forwarded to the server proxy
via a request header). Server-side keys in `.env.local` are used as a fallback
when no key is saved in the browser: `GEMINI_API_KEY`, `DEEPSEEK_API_KEY`,
`OPENCODE_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`.

## Deploy lên Render.com

This app has an Express backend (AI proxy + PDF parsing), so it needs a Node host
(GitHub Pages alone cannot run it). Deploy both the UI and API together on
[Render](https://render.com):

1. Push the repo to GitHub.
2. On Render: **New › Web Service** → connect the repo.
   - Build Command: `npm install --include=dev && npm run build`
   - Start Command: `npm start`
   - Runtime: Node (20+); the server listens on `PORT` and binds `0.0.0.0`.
3. Optional: add `GEMINI_API_KEY` under **Environment Variables**. Other providers
   (DeepSeek, OpenCode Go, Groq, OpenRouter, and Gemini too) can be entered in
   **Cài đặt** and are stored in the browser's `localStorage`.
4. Optional: a `render.yaml` blueprint is included for one-click setup.

Notes: `.env.local` is git-ignored and not uploaded. On Render's free plan the
service sleeps after ~15 minutes of inactivity (cold start ~30–60s). All user
data (progress, question bank, API keys) lives in the browser, so no disk is needed.

To keep the free instance awake, create a free HTTP(s) monitor on
[UptimeRobot](https://uptimerobot.com) (or similar) that pings
`https://<your-service>.onrender.com/api/health` every 5 minutes.
`GET /api/health` returns `200 {"ok":true,"status":"ok",...}` and does not call
any AI provider. (Render still restarts free services occasionally for
maintenance, and monthly free hours are capped at 750.)

## Local-first data

The app no longer uses Firebase. Knowledge Map data (topic progress and incorrect
questions) is stored in the browser's `localStorage`:

- `ai_quiz_topic_progress_v1`
- `ai_quiz_incorrect_questions_v1`

Use **Bản đồ tri thức › Xuất JSON / Nhập JSON** to back up or restore that data.
Clearing the browser's site data will remove it.

## Question bank (accurate quizzes from a document)

Upload a Markdown/plain-text answer key in this format:

```md
## Câu 16. Nội dung câu hỏi
- A. ...
- B. ...
- C. ...
- D. ... **← ĐÁP ÁN ĐÚNG**
**Đáp án đúng: D**
```

The app parses the bank (question, options, answer key) into
`localStorage` (`ai_quiz_question_bank_v1`), lets you choose ranges like
`1-100, 201-262` and generates quizzes directly from the source. Two modes:

- **Nguyên văn** — answers come 100% from the document, no AI call.
- **AI diễn đạt lại** — AI rewrites the question stem only; options and the
  correct answer always stay from the document.

**Cải thiện điểm yếu** (in "Luyện tập thêm") re-quizzes the questions you got
wrong first (current session + saved wrong answers), then fills the remaining
slots with unused bank questions. Without a bank, the AI generates new variants
and the server verifies each answer against the original correct answer before
returning it; variants that fail verification are replaced by the original question.

Wrong answers are saved with their source number and user answer. Answering the
same question correctly later removes it from the bank (matched by stored id,
source number, or exact wording), and answering it wrong again updates the
existing entry instead of creating a duplicate.




