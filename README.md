# Bootcamp AWS desde cero — material de clases 3 y 5

Código Facilito × AWS · noviembre–diciembre 2026

| Clase | Fecha | Tema | Carpeta |
|---|---|---|---|
| 3 | 30/11/2026 | Agentes de IA + AWS: el nuevo toolkit de integración | [`clase-03/`](clase-03/) |
| 5 | 04/12/2026 | Almacenamiento y bases de datos | [`clase-05/`](clase-05/) |

## El proyecto del bootcamp: **StudyNotes**

Una app para guardar apuntes de estudio con archivos adjuntos (PDFs, imágenes, diagramas).
Es lo bastante chica para construirla en 8 clases y lo bastante real para llevarla al hackathon.

| Clase | Qué gana StudyNotes |
|---|---|
| 1–2 | Cuenta nueva, proyecto `bootcamp-studynotes`, equipo invitado, límite de gasto |
| **3** | El agente conectado a la cuenta despliega el primer recurso: un endpoint `/health` (Lambda + Function URL) con CDK |
| 4 | API HTTP serverless (API Gateway + Lambda) con rutas `/notes` en memoria |
| **5** | Los apuntes se guardan en **DynamoDB** y los adjuntos en **S3** (subida directa con URL prefirmada) |
| 6 | Frontend publicado con CDN + inicio de sesión (el `userId` sale del token, no de un header) |
| 7 | Feature **Summarize note** con Amazon Bedrock |
| 8 | Observabilidad, IaC compartida, limpieza de recursos → hackathon |

## Extra: starter kit

[**studynotes-starter**](https://github.com/parraletz/studynotes-starter) es StudyNotes listo para usar con tu
agente de IA: un prompt para preparar tu ambiente, la app sobre **AWS Lambda Web Functions + DynamoDB** con
topes de costo, y prompts guiados para desplegar y agregar features. Ideal para el hackathon.

## Estructura

```
clase-03/
  README.md            guía para alumnos (instalación del toolkit, seguridad, checklist)
  prompts.md           prompts usados en la demo, en orden
  policies/            ejemplo de política IAM con guardarraíles para el agente
  app/                 solución de referencia: CDK + Lambda /health
clase-05/
  README.md            guía para alumnos (S3, DynamoDB vs RDS/Aurora, costos)
  prompts.md           prompts usados en la demo, en orden
  modelado.md          patrones de acceso y diseño de la tabla
  app/                 solución de referencia: API + DynamoDB + S3
```

El código de `app/` es la **solución de referencia**: en clase lo genera el agente y lo
comparamos contra esto. Si el agente se atora o el tiempo aprieta, se despliega esto directamente.

## Requisitos (alumnos)

- Cuenta de AWS creada con el nuevo flujo (clase 1) y un proyecto con límite de gasto (clase 2)
- AWS CLI **2.35.0 o superior** (`aws --version`)
- Node.js 20+ y `npx`
- [`uv`](https://docs.astral.sh/uv/) (lo usa el proxy del MCP Server de AWS)
- Un agente de programación: Kiro, Claude Code, Cursor, Codex, Devin u otro con soporte MCP
