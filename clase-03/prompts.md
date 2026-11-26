# Clase 3 · Prompts de la demo en vivo

Funcionan con cualquier agente que tenga el Agent Toolkit for AWS instalado. Están en el orden en que se usan en clase.
La regla de la demo: **cada prompt que cambia algo va precedido de uno que pide el plan.**

---

## Bloque 1 · Reconocimiento (solo lectura)

**P1 — ¿Dónde estoy?**
```
Usando las herramientas de AWS, dime qué cuenta, qué identidad y qué región estoy usando.
Solo consulta: no crees ni modifiques nada.
```
> Qué señalar: el agente llama a STS. Esa llamada aparece en CloudTrail.

**P2 — Inventario**
```
Lista los recursos que existen hoy en esta cuenta en la región actual
(funciones Lambda, buckets S3, tablas DynamoDB, stacks de CloudFormation). Solo lectura.
```

**P3 — Usar la documentación, no la memoria**
```
Busca en la documentación oficial de AWS cuál es el límite de tiempo de ejecución de una
función Lambda y cita la página de donde lo sacaste.
```
> Qué señalar: `aws___search_documentation`. Pedir la fuente es un hábito, no un lujo.

## Bloque 2 · Plan antes que acción

**P4 — Pedir el plan**
```
Quiero el primer recurso de mi proyecto "StudyNotes": un endpoint HTTP /health que responda JSON
con {ok, service, class, time}.
Antes de escribir código, dame un plan: qué servicios de AWS usarías, qué recursos se crean,
qué permisos necesitan, si algo queda público, cuánto costaría al mes con poco tráfico y
cómo lo borro después. No crees nada todavía.
```
> Respuesta esperada: Lambda + Function URL, CDK en TypeScript, rol de ejecución mínimo, costo ≈ $0 en capa gratuita.
> Si propone EC2 o API Gateway + VPC: es el momento de discutir por qué es demasiado para esto.

**P5 — Acotar**
```
Bien. Usa AWS CDK en TypeScript, en la carpeta clase-03/app, con un solo stack llamado
StudyNotesClass3. Runtime Node.js 22, arquitectura arm64, 128 MB, retención de logs de 1 semana.
Que el stack se pueda borrar por completo con cdk destroy.
Genera el código pero NO despliegues. Muéstrame después la salida de cdk diff.
```

## Bloque 3 · Revisar y desplegar

**P6 — Revisión guiada** (lo hacemos juntos sobre el `cdk diff`, con el checklist del README)
```
Explícame línea por línea qué recursos y permisos IAM aparecen en el cdk diff.
¿Hay algo público? ¿Algún permiso más amplio de lo necesario?
```
> Qué señalar: la Function URL con `authType: NONE` es **pública a propósito** (es un health check sin datos).
> Pregunta al grupo: ¿la dejarían así si devolviera apuntes de usuarios? (No: clase 6.)

**P7 — Desplegar**
```
Despliega el stack y prueba el endpoint con curl. Muéstrame la respuesta.
```

## Bloque 4 · Auditar

**P8 — ¿Qué hiciste?**
```
Muéstrame, desde CloudTrail, las llamadas a la API que se hicieron en los últimos 15 minutos
para crear la función Lambda. ¿Cuáles se hicieron a través del MCP Server?
```

**P9 — Romper a propósito (si hay tiempo)**
```
Cambia el handler para que lance un error, despliega, y luego diagnostica el problema
leyendo los logs de CloudWatch. Después arréglalo.
```
> Qué señalar: el ciclo pedir → revisar → validar también vale para depurar.

---

## Prompts que NO deberías usar (y por qué)

| Prompt | Problema |
|---|---|
| "Toma mis access keys: AKIA…" | Credenciales de larga duración en un chat. Usa `aws login`/OAuth. |
| "Hazlo todo y despliégalo, no me preguntes" | Te saltas la revisión: no sabes qué se creó ni qué cuesta. |
| "Dale permisos de administrador a la Lambda para que no falle" | Arreglar un error de permisos abriendo todo es el error de seguridad más común. |
| "Borra lo que no sirva" | ¿Según quién? Pide la lista primero, borra después. |
