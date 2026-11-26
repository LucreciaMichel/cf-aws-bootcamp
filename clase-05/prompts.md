# Clase 5 · Prompts de la demo en vivo

Punto de partida: la API de la clase 4 desplegada (API Gateway HTTP + Lambda con rutas `/notes` en memoria).
Si no la tienes, despliega `clase-05/app` y salta al bloque 3.

---

## Bloque 1 · Decidir antes de construir

**P1 — Que el agente argumente (y nosotros juzguemos)**
```
Mi app StudyNotes guarda apuntes de estudio (title, content, tags) con archivos adjuntos
(PDF e imágenes de hasta 10 MB). Consultas: listar los apuntes de un usuario del más reciente
al más viejo, ver un apunte con sus adjuntos, crear y borrar. Tráfico bajo y variable.
Tengo un límite de gasto mensual en el proyecto.
Compara DynamoDB, Aurora Serverless v2 y RDS PostgreSQL para los apuntes, y dime dónde
guardarías los archivos. Incluye costo mínimo mensual sin tráfico. Usa la documentación de AWS
y cita fuentes. No crees nada.
```
> Qué señalar: el costo **mínimo sin tráfico** decide mucho en un proyecto con límite de gasto.
> Verificamos al menos un número en la calculadora frente al grupo.

**P2 — Modelado**
```
Diseña una sola tabla de DynamoDB para esos patrones de acceso. Dame PK, SK y ejemplos de items
para un usuario con dos apuntes, uno de ellos con un adjunto. Explica cómo resuelves cada consulta.
```
> Comparar contra [`modelado.md`](modelado.md). Si el agente propone un `Scan`: es el momento de explicar por qué no.

## Bloque 2 · Infraestructura

**P3 — Plan de cambios**
```
Agrega al stack CDK de StudyNotes:
- una tabla DynamoDB on-demand con PK y SK string,
- un bucket S3 privado (Block Public Access, cifrado, solo HTTPS, CORS para PUT y GET,
  regla que aborte subidas incompletas tras 1 día),
- permisos para que la Lambda de la API lea y escriba SOLO en esa tabla y ese bucket.
Que todo se borre con cdk destroy. Genera el código y muéstrame el cdk diff. No despliegues.
```

**P4 — Revisión del diff** (con el checklist de la clase 3)
```
En el cdk diff, ¿qué permisos IAM recibe la Lambda exactamente? ¿Alguno usa "*"?
¿El bucket puede llegar a ser público de alguna forma?
```
> Qué señalar: `grantReadWriteData` y `grantPut` generan políticas acotadas al ARN de la tabla y del bucket.

## Bloque 3 · Código de la API

**P5 — Persistir apuntes**
```
Cambia las rutas POST /notes, GET /notes y GET /notes/{id} para que usen la tabla
con el diseño que acordamos. Por ahora el usuario viene del header x-user-id (valor por
defecto "demo"); marca eso como temporal en un comentario. Valida la entrada y responde 400
con un mensaje claro si falta el título.
```

**P6 — Adjuntos con URL prefirmada**
```
Agrega POST /notes/{id}/attachments: recibe {name, contentType}, valida que el tipo sea png, jpeg,
webp, pdf o texto, genera una URL prefirmada de PUT a S3 que expire en 5 minutos con la llave
users/<userId>/notes/<id>/<name>, y guarda la referencia en la tabla.
GET /notes/{id} debe devolver los adjuntos con una URL de descarga prefirmada.
```

**P7 — Borrado consistente**
```
Agrega DELETE /notes/{id} que borre el apunte, sus adjuntos en la tabla y los objetos en S3.
```

## Bloque 4 · Desplegar y comprobar

**P8**
```
Despliega y prueba el flujo completo con curl: crear un apunte, listarlo, pedir la URL de
subida, subir un archivo, ver el apunte con su adjunto y borrarlo. Luego demuestra que el
usuario "beto" no ve los apuntes de "ana".
```

**P9 — Inspeccionar como humano**
```
Muéstrame con la CLI los items que quedaron en la tabla para USER#ana y los objetos del bucket.
```
> Abrir también la consola de DynamoDB (Explore items) y de S3: ver los datos con los propios ojos.

---

## Para discutir con el grupo: ¿dónde lo guardarías?

Cuatro features nuevas de StudyNotes. El grupo vota dónde guardaría cada una y por qué, y luego se revela la respuesta.

| Función | Respuesta | Por qué |
|---|---|---|
| **Export notes as ZIP**: descargar todos mis apuntes | **S3** | Archivo grande que se descarga una vez: se genera, se guarda en S3 y se entrega con URL prefirmada |
| **Likes counter**: “me gusta” por apunte | **DynamoDB** | Atributo del item; `UpdateItem` con `ADD` suma de forma atómica |
| **Version history**: versiones de un apunte | **DynamoDB** | Un item por versión (`NOTE#id#V#0003`): una `Query` trae el historial |
| **Teacher dashboard**: apuntes por curso y mes | **SQL / Athena** | Cruza y agrupa: con nuestro modelo obligaría a un `Scan` |

Bonus: hoy guardamos el adjunto en la tabla antes de que el archivo llegue a S3. ¿Qué pasa si la subida falla?
(Un evento `ObjectCreated` de S3 puede confirmar el adjunto.)
