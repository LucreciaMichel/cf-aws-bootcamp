# Clase 3 · Agentes de IA + AWS: el nuevo toolkit de integración

**30 de noviembre de 2026** · Bootcamp AWS desde cero · Código Facilito × AWS

> Guía para después de la clase. Sigue los pasos en orden; cada uno termina con un ✅ que puedes verificar.

## Lo que te llevas de esta clase

1. Las cuatro formas de hablar con AWS (consola, CLI, SDK, agente) y cuándo conviene cada una.
2. El **Agent Toolkit for AWS** instalado en *tu* agente.
3. Un agente que trabaja con permisos acotados a tu proyecto, y la costumbre de revisar lo que hace.
4. Tu primer recurso desplegado por un agente: el endpoint `/health` de **StudyNotes**.

---

## 1. Cuatro formas de trabajar con AWS

| Forma | Ejemplo | Úsala para |
|---|---|---|
| **Consola** | Abrir S3 en el navegador | Explorar, ver el estado, aprender qué existe |
| **CLI** | `aws s3 ls` | Tareas puntuales, scripts, automatizar |
| **SDK** | `new S3Client()` en tu código | Que *tu aplicación* use AWS |
| **Agente de IA** | "Créame una función Lambda que…" | Construir, desplegar y depurar más rápido, **revisando lo que hace** |

El agente no reemplaza a las otras tres: **las usa**. Por debajo llama a las mismas APIs que la CLI y la consola,
así que todo lo que sabes de permisos y costos sigue aplicando.

## 2. ¿Qué es el Agent Toolkit for AWS?

Es el punto de integración oficial entre agentes de programación y AWS (lanzado en mayo de 2026; sucede a los
servidores MCP y skills de AWS Labs). No tiene costo adicional: solo pagas los recursos que el agente cree.

Tiene tres piezas:

| Pieza | Qué es | Para qué le sirve al agente |
|---|---|---|
| **AWS MCP Server** | Servidor MCP administrado por AWS (`https://aws-mcp.<región>.api.aws/mcp`) | Llamar a las APIs de AWS, buscar en la documentación y ejecutar scripts en un sandbox, todo auditado en CloudTrail |
| **Skills** | Más de 40 guías de buenas prácticas (serverless, CDK, bases de datos, IAM, observabilidad…) | Saber *cómo* hacer las cosas bien en AWS, no solo *qué* llamar |
| **Plugins** | Paquetes que instalan MCP + skills de una vez (`aws-core`, `aws-agents`, `aws-data-analytics`…) | Instalación en un paso en Claude Code, Codex, Cursor y Devin |

Herramientas que verás aparecer en tu agente: `aws___search_documentation`, `aws___read_documentation`,
`aws___retrieve_skill`, `aws___run_script`.

## 3. Instalación

### 3.1 Requisitos

```bash
aws --version          # aws-cli/2.35.0 o superior
uv --version           # https://docs.astral.sh/uv/
node --version         # v20+
```

### 3.2 Inicia sesión en tu proyecto

En el nuevo AWS, cada proyecto es en realidad una cuenta dentro de una organización que AWS creó por ti. Inicia
sesión con la CLI **en el proyecto del bootcamp**:

```bash
aws login
aws sts get-caller-identity   # ✅ debe mostrar la cuenta de tu proyecto bootcamp-studynotes
```

> Las credenciales de `aws login` son temporales: rotan solas cada 15 minutos y la sesión dura hasta 12 horas.
> **Nunca** pegues access keys de larga duración en el chat del agente ni en archivos del repo.

### 3.3 Opción A: el asistente de la CLI (recomendada)

```bash
aws configure agent-toolkit
```

El asistente detecta qué agentes tienes instalados, instala las skills por defecto y configura el MCP Server.
Reinicia tu agente al terminar.

Para administrar las skills después:

```bash
aws agent-toolkit list-installed-skills
aws agent-toolkit list-available-skills --category-filter aws-core
aws agent-toolkit search-skills --search-query serverless
aws agent-toolkit add-skill --skill-name aws-serverless --agent kiro
```

### 3.4 Opción B: plugin de tu agente

| Agente | Instalación |
|---|---|
| Claude Code | `/plugin install aws-core@claude-plugins-official` y luego `/reload-plugins` |
| Codex | `codex plugin marketplace add aws/agent-toolkit-for-aws` y luego `/plugins` → `aws-core` |
| Cursor | Settings → Plugins → Team Marketplaces → agrega `aws/agent-toolkit-for-aws` → instala `aws-core` |
| Devin | `devin plugins install aws/agent-toolkit-for-aws#plugins/aws-core` |
| Kiro y otros con MCP | Configura el MCP Server a mano (ver [Quick Start](https://docs.aws.amazon.com/agent-toolkit/latest/userguide/quick-start.html)) y luego `npx skills add aws/agent-toolkit-for-aws/skills` |

> ⚠️ Si ya tenías los servidores viejos `aws-api-mcp-server` o `aws-knowledge-mcp-server`, quítalos para que no choquen.

### 3.5 Autenticación del MCP Server: dos caminos

| | **OAuth 2.1** (simple) | **SigV4** (avanzado) |
|---|---|---|
| Cómo | Tu agente abre el navegador e inicias sesión en AWS | Un proxy local (`uvx mcp-proxy-for-aws-cli`) firma con tus credenciales de la CLI |
| Requiere | Política `AWSMCPSignInOAuthAccessPolicy` en tu identidad | `aws login` funcionando |
| Duración | Token de 1 h, se renueva hasta 12 h | La de tu sesión de CLI |
| Ventajas | Nada que instalar | Varios perfiles/cuentas, **modo solo lectura**, región por defecto |

✅ **Prueba de humo:** pídele a tu agente *"¿Qué cuenta y región de AWS estoy usando? Solo consulta, no crees nada."*

## 4. Seguridad al delegar en un agente

El agente actúa **con tus permisos**. Si tu identidad puede borrar una base de datos, el agente también.

### Las cinco reglas del bootcamp

1. **Proyecto aislado.** El agente trabaja en `bootcamp-studynotes`, nunca en una cuenta con cosas importantes. El
   límite de gasto del proyecto es tu red de seguridad para el costo.
2. **Permisos mínimos.** Dale a la identidad del agente solo lo que necesita. Las condiciones IAM
   `aws:ViaAWSMCPService` y `aws:CalledViaAWSMCP` distinguen llamadas hechas a través del MCP Server de las tuyas
   directas: úsalas para prohibirle al agente acciones destructivas (ejemplo en [`policies/`](policies/)).
3. **Credenciales temporales.** `aws login` o OAuth. Nada de access keys en el chat, en `.env` del repo, ni en prompts.
4. **Plan antes que acción.** Pide primero el plan; aprueba; luego ejecuta. Para infraestructura, el plan es `cdk diff`.
5. **Todo queda auditado.** Revisa en CloudTrail lo que el agente hizo; nada de "confío en que lo hizo bien".

### Checklist para revisar lo que crea el agente

- [ ] ¿Entiendo **cada** recurso del plan / `cdk diff`?
- [ ] ¿Hay algo público que no pedí? (buckets, Function URLs, security groups `0.0.0.0/0`)
- [ ] ¿Algún permiso con `"Action": "*"` o `"Resource": "*"` que no se justifique?
- [ ] ¿Qué cuesta esto si lo dejo prendido un mes?
- [ ] ¿Cómo lo borro? (`cdk destroy` debe dejar la cuenta limpia)
- [ ] ¿Lo probé yo, no solo el agente?

## 5. Práctica: el primer recurso de StudyNotes

Los prompts exactos están en [`prompts.md`](prompts.md). La solución de referencia está en [`app/`](app/).

```bash
cd clase-03/app
npm install
npx cdk bootstrap        # solo la primera vez por cuenta/región
npx cdk diff             # 👀 revisa el plan
npx cdk deploy
curl "$(aws cloudformation describe-stacks --stack-name StudyNotesClass3 \
  --query "Stacks[0].Outputs[?OutputKey=='HealthUrl'].OutputValue" --output text)"
# ✅ {"ok":true,"service":"studynotes","class":3,...}
```

### Ver lo que hizo el agente en CloudTrail

```bash
aws cloudtrail lookup-events \
  --lookup-attributes AttributeKey=EventSource,AttributeValue=lambda.amazonaws.com \
  --max-results 10 --query "Events[].{hora:EventTime,evento:EventName,quien:Username}"
```

### Limpieza (si no vas a seguir a la clase 4)

```bash
npx cdk destroy
```

## Tarea

1. Instala el toolkit en el agente que vayas a usar en el hackathon.
2. Pídele al agente que agregue a `/health` la región y la hora del servidor. Revisa el diff **antes** de desplegar.
3. Busca en CloudTrail el `UpdateFunctionCode` de tu cambio.

## Referencias

- [Anuncio: Agent Toolkit for AWS](https://aws.amazon.com/about-aws/whats-new/2026/05/agent-toolkit/)
- [Quick Start del toolkit](https://docs.aws.amazon.com/agent-toolkit/latest/userguide/quick-start.html)
- [Configurar el AWS MCP Server (OAuth / SigV4)](https://docs.aws.amazon.com/agent-toolkit/latest/userguide/getting-started-aws-mcp-server.html)
- [Instalación desde la AWS CLI](https://docs.aws.amazon.com/agent-toolkit/latest/userguide/aws-cli.html)
- [Repositorio: aws/agent-toolkit-for-aws](https://github.com/aws/agent-toolkit-for-aws)
