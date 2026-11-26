# Guardarraíles IAM para el agente

`deny-destructivo-via-mcp.json` es una política que se **agrega** a la identidad con la que trabaja el agente.
No da permisos: solo **niega** acciones destructivas cuando la llamada llega a través del AWS MCP Server.
Tú, desde la consola o la CLI directa, sigues pudiendo hacerlas.

Se apoya en las claves de condición que documenta AWS para el MCP Server:

- `aws:ViaAWSMCPService`: la petición pasó por el AWS MCP Server.
- `aws:CalledViaAWSMCP`: la petición la hizo un servicio en nombre del MCP Server.

> ⚠️ Antes de usarla en algo real, verifica el tipo y los valores de estas claves en la
> [documentación del toolkit](https://docs.aws.amazon.com/agent-toolkit/latest/userguide/). En el bootcamp la usamos
> para mostrar la idea en clase.

```bash
aws iam create-policy \
  --policy-name StudyNotesAgentNoDelete \
  --policy-document file://deny-destructivo-via-mcp.json
```

Ojo: si despliegas con `cdk deploy` desde tu terminal, la llamada la hace CloudFormation **en tu nombre** y no pasa
por el MCP Server, así que esta política no la bloquea. Protege contra el agente llamando APIs de borrado directamente.
