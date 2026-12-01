from pathlib import Path
from fastapi import FastAPI, Request
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates

BASE_DIR = Path(__file__).resolve().parent.parent
FRONTEND_DIR = BASE_DIR / "frontend"
STATIC_DIR = FRONTEND_DIR / "static"
TEMPLATE_DIR = FRONTEND_DIR / "templates"

app = FastAPI(title="Virtual Pet", version="0.1.0", description="Ein kleines virtuelles Haustier")
app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")
templates = Jinja2Templates(directory=str(TEMPLATE_DIR))


@app.get("/", include_in_schema=True)
async def home(request: Request):
    return templates.TemplateResponse(
        request=request,
        name="index.html",
        context={"pet_name": "Blue"},
    )


@app.get("/health")
async def health():
    return {"status": "online", "application": "Virtual Pet"}
