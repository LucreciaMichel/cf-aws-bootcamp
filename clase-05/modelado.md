# Clase 5 · Modelado de datos de StudyNotes

En DynamoDB no se empieza por las tablas. Se empieza por **las preguntas que va a hacer la app** (patrones de acceso)
y se diseñan las llaves para responderlas en una sola consulta.

## 1. Entidades

- **Note** (`itemType: "note"`): `title`, `content`, `tags`, `createdAt`. Pertenece a un usuario.
- **Attachment** (`itemType: "attachment"`): archivo (PDF, imagen) adjunto a un `note`. Los **bytes** viven en S3; en DynamoDB solo va la **referencia**.

## 2. Patrones de acceso

| # | Pregunta de la app | Operación |
|---|---|---|
| A1 | Crear un apunte | `PutItem` |
| A2 | Listar los apuntes de un usuario, del más reciente al más viejo | `Query` PK = `USER#u`, SK empieza con `NOTE#`, orden descendente |
| A3 | Ver un apunte con sus adjuntos | `Query` PK = `USER#u`, SK empieza con `NOTE#id` |
| A4 | Agregar un adjunto a un apunte | URL prefirmada de S3 + `PutItem` de la referencia |
| A5 | Borrar un apunte | `Query` (A3) + `BatchWriteItem` de los items + `DeleteObjects` en S3 |

## 3. Diseño de la tabla (una sola tabla)

| PK | SK | Atributos |
|---|---|---|
| `USER#ana` | `NOTE#mipq3k2ax7f3` | `title`, `content`, `tags`, `createdAt` |
| `USER#ana` | `NOTE#mipq3k2ax7f3#ATT#diagrama.png` | `s3Key`, `contentType`, `name`, `createdAt` |
| `USER#ana` | `NOTE#mimz81c0b2q9` | … |

Por qué así:

- El **id del apunte empieza con la fecha**: 8 caracteres del timestamp en base 36 (ordenan alfabéticamente igual
  que cronológicamente) + 4 aleatorios. Así A2 sale ordenado gratis con `ScanIndexForward: false`, y el id cabe en
  una URL sin escapar nada (`/notes/mipq3k2ax7f3`).
- Los adjuntos **comparten prefijo** con su apunte: A3 trae apunte + adjuntos en **una** consulta.
- Todo cuelga de `USER#…`: un usuario nunca puede leer datos de otro si la API siempre fija la PK desde la identidad
  (en la clase 6 la identidad saldrá del token de login).

> Truco para A2: al listar, filtramos los items cuyo SK contiene `#ATT#`. Con más volumen conviene un GSI o un
> prefijo distinto para adjuntos; para el bootcamp, simple gana.

## 4. ¿Y si fuera relacional?

```sql
CREATE TABLE notes (
  id         UUID PRIMARY KEY,
  user_id    TEXT NOT NULL,
  title      TEXT NOT NULL,
  content    TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE attachments (
  id           UUID PRIMARY KEY,
  note_id      UUID REFERENCES notes(id) ON DELETE CASCADE,
  s3_key       TEXT NOT NULL,
  content_type TEXT,
  size_bytes   INTEGER
);
CREATE INDEX ON notes (user_id, created_at DESC);
```

Mismo resultado, otra filosofía: en SQL modelas las **entidades** y luego escribes las consultas que quieras
(JOINs, agregaciones, reportes ad hoc). En DynamoDB modelas las **consultas** y a cambio obtienes latencia
constante y pago por petición sin servidor que administrar.

## 5. Cuándo elegir cada una

| Elige… | Cuando… |
|---|---|
| **DynamoDB** | Conoces tus patrones de acceso, buscas por llave, tráfico variable o impredecible, quieres pagar por uso y cero administración |
| **Aurora / RDS** | Necesitas JOINs, transacciones complejas entre muchas tablas, reportes ad hoc, o tu equipo/ORM ya habla SQL |
| **Aurora DSQL / Aurora Serverless v2** | Quieres SQL pero con escalado automático y menos operación (revisa el costo mínimo antes) |
| **S3** | Archivos: imágenes, PDFs, videos, exports. **Nunca** guardes los bytes en la base de datos |
