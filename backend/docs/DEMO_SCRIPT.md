# IntelliQuery Live Demo Script (~8 Minutes)

> **Cold-start note:** If demoing after the app has been idle, allow **30–60 seconds** for the free-tier Render instance to wake up before starting the script.

**Live URL:** https://intelliquery-infy-ae10.onrender.com

1. **Register & Login (1 min)**:
   - Open `https://intelliquery-infy-ae10.onrender.com` (redirects to `/login`).
   - Click **Sign up**, register a new account, and land on the ChatGPT-style workspace.
2. **Multi-Domain Document Upload (1 min)**:
   - Drag and drop an HR policy PDF and a Product Manual PDF into the upload zone / sidebar `+`.
   - Observe real-time status dots (`amber pulse -> green`) and toast confirmations.
3. **Factual Query & Transparency Drawer (1.5 min)**:
   - Ask a factual question (e.g., *"How many PTO days do employees get?"*).
   - Point out live thinking status, streamed tokens, inline `[1]` citation chip, and click it to open the **Response Transparency** drawer (Sources, Confidence, Reasoning latency timeline).
4. **Ambiguous Query & Clarification (1 min)**:
   - Ask *"Tell me about it"*.
   - Show the single concrete clarifying question with clickable option chips + **Answer anyway**.
5. **Multi-Turn Follow-Up & Voice Query (1.5 min)**:
   - Ask a follow-up using a pronoun (*"What about sick leave carry-over?"*) to demonstrate `Memory Rewrite`.
   - Click the microphone button in the composer to dictate a question and click **Speak** on the answer.
6. **Analytics & Knowledge-Gap Detection (1 min)**:
   - Ask an out-of-scope question 3 times to trigger abstention.
   - Open **Analytics** from the sidebar to show the updated KPI cards, trend chart, and **Knowledge Gaps** recommendation panel.
7. **Private Session Persistence (1 min)**:
   - Click the user profile in the sidebar footer -> **Log out**.
   - Log back in and show that all chat sessions (with auto-generated titles) and documents are privately persisted.
