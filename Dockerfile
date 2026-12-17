FROM node:20-slim AS frontend
WORKDIR /web
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM python:3.11-slim
WORKDIR /app
RUN useradd -m -u 1000 user && mkdir -p /app/data && chown -R user:user /app
ENV HOME=/home/user \
    PATH=/home/user/.local/bin:$PATH \
    HF_HOME=/home/user/.cache/huggingface \
    MALLOC_ARENA_MAX=2 \
    OMP_NUM_THREADS=1 \
    MKL_NUM_THREADS=1 \
    OPENBLAS_NUM_THREADS=1 \
    TOKENIZERS_PARALLELISM=false \
    PYTORCH_NO_CUDA_MEMORY_CACHING=1 \
    ANONYMIZED_TELEMETRY=False
COPY --chown=user backend/requirements.txt .
USER user
RUN pip install --no-cache-dir --default-timeout=120 --retries 10 --index-url https://download.pytorch.org/whl/cpu torch==2.4.1 && \
    pip install --no-cache-dir --default-timeout=120 --retries 10 -r requirements.txt
RUN python -c "from huggingface_hub import hf_hub_download; hf_hub_download('sentence-transformers/all-MiniLM-L6-v2', 'onnx/model.onnx'); hf_hub_download('sentence-transformers/all-MiniLM-L6-v2', 'tokenizer.json')"
COPY --chown=user backend/ .
COPY --chown=user --from=frontend /web/dist ./static
EXPOSE 7860
CMD uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-7860} --workers 1 --loop asyncio
