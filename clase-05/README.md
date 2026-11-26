# Clase 5 · Almacenamiento y bases de datos

**4 de diciembre de 2026** · Bootcamp AWS desde cero · Código Facilito × AWS

> Guía para después de la clase. Requiere tener el Agent Toolkit instalado (clase 3) y la API de la clase 4.

## Lo que te llevas de esta clase

1. Saber dónde va cada dato: **archivos → S3**, **registros → base de datos**.
2. Elegir entre **DynamoDB** (NoSQL) y **RDS/Aurora** (relacional) con criterios, no por moda.
3. Modelar una tabla de DynamoDB a partir de los patrones de acceso.
4. StudyNotes guardando apuntes en DynamoDB y adjuntos en S3, con subida directa desde el navegador.

---

## 1. Tres preguntas antes de elegir dónde guardar

1. **¿Es un archivo o un registro?** Imagen, PDF o video → S3. Fila con campos → base de datos.
2. **¿Cómo lo voy a consultar?** "Dame X por su llave" → DynamoDB. "Cruza X con Y y agrupa por Z" → SQL.
3. **¿Cuánto tráfico y qué tan predecible?** Poco o variable → algo que cobre por petición. Constante y alto → capacidad reservada.

## 2. Amazon S3 en 5 ideas

| Idea | Qué significa para ti |
|---|---|
| **Bucket + key** | No hay carpetas reales: `users/ana/notes/123/diagrama.png` es solo un nombre largo |
| **Privado por defecto** | Block Public Access encendido. No lo apagues para "que funcione" |
| **URL prefirmada** | Tu API firma un permiso temporal (5 min) y el navegador sube o descarga **directo** de S3 |
| **Clases de almacenamiento** | Standard para lo que se usa; Intelligent-Tiering si no sabes; Glacier para archivo |
| **Reglas de ciclo de vida** | Borran o mueven objetos viejos solos (y limpian subidas incompletas) |

### ¿Por qué URL prefirmada y no subir a través de la Lambda?

```
❌ Navegador ──(archivo 8 MB)──► API Gateway ──► Lambda ──► S3
   límite de payload, pagas tiempo de Lambda, más lento

✅ Navegador ──(pide permiso)──► API ──► Lambda firma URL
   Navegador ──(archivo 8 MB)──────────────────────────► S3
```

## 3. DynamoDB vs RDS/Aurora

| | **DynamoDB** | **RDS / Aurora** |
|---|---|---|
| Modelo | Llave-valor / documentos | Tablas relacionales, SQL |
| Diseñas a partir de | Las **consultas** que harás | Las **entidades** que existen |
| JOINs / reportes ad hoc | No | Sí |
| Escala | Automática, latencia de un dígito de ms | Vertical + réplicas de lectura (Aurora Serverless v2 / DSQL escalan solos) |
| Servidor que administrar | Ninguno | Instancia, parches, VPC, conexiones |
| Costo sin tráfico | **≈ $0** en modo on-demand (pagas almacenamiento) | Pagas la instancia **cada hora**, la uses o no |
| Ideal para | APIs serverless, perfiles, carritos, sesiones, IoT | ERPs, finanzas, reportes, apps con ORM ya escritas en SQL |

> **Para StudyNotes elegimos DynamoDB**: sabemos exactamente qué consultas hacemos, el tráfico del bootcamp es
> bajo y variable, y no queremos pagar una instancia prendida 24/7 contra el límite de gasto del proyecto.

El diseño de la tabla está explicado en [`modelado.md`](modelado.md).

## 4. Costos (orden de magnitud)

| Servicio | Por qué cobra | Para StudyNotes en el bootcamp |
|---|---|---|
| S3 Standard | GB almacenados al mes + peticiones + transferencia de salida | Centavos |
| DynamoDB on-demand | Lecturas y escrituras por petición + GB almacenados | Centavos o cubierto por la capa gratuita |
| RDS / Aurora provisionado | Horas de instancia + almacenamiento + I/O | **Decenas de dólares al mes** aunque nadie la use |

Consulta los precios vigentes de tu región en la [calculadora de AWS](https://calculator.aws/) y recuerda que el
límite de gasto del proyecto (clase 2) es tu red de seguridad.

## 5. Práctica: StudyNotes con datos reales

Los prompts exactos están en [`prompts.md`](prompts.md). La solución de referencia está en [`app/`](app/).

### Rutas de la API

| Método | Ruta | Qué hace |
|---|---|---|
| `GET` | `/health` | Estado del servicio |
| `POST` | `/notes` | Crea un apunte `{title, content, tags}` |
| `GET` | `/notes` | Lista mis apuntes, más recientes primero |
| `GET` | `/notes/{id}` | Un apunte con sus adjuntos (URLs de descarga temporales) |
| `POST` | `/notes/{id}/attachments` | Pide una URL prefirmada `{name, contentType}` para subir un archivo |
| `DELETE` | `/notes/{id}` | Borra el apunte, sus adjuntos y los archivos en S3 |

> ⚠️ El usuario se manda en el header `x-user-id` **solo durante esta clase**. Cualquiera podría mandar otro
> nombre. En la clase 6 lo reemplazamos por el token de inicio de sesión.

### Desplegar y probar

```bash
cd clase-05/app
npm install
npx cdk diff      # 👀 revisa: 1 tabla, 1 bucket privado, 1 Lambda, 1 API, permisos acotados
npx cdk deploy

API=$(aws cloudformation describe-stacks --stack-name StudyNotesClass5 \
  --query "Stacks[0].Outputs[?OutputKey=='ApiUrl'].OutputValue" --output text)

# 1. Crear un apunte
curl -s -X POST "$API/notes" -H "x-user-id: ana" -H "content-type: application/json" \
  -d '{"title":"Regiones y AZs","content":"Una región tiene 3+ zonas de disponibilidad","tags":["clase1"]}'

# 2. Listar
curl -s "$API/notes" -H "x-user-id: ana"

# 3. Pedir URL de subida y subir un archivo directo a S3
ID=$(curl -s "$API/notes" -H "x-user-id: ana" | jq -r '.notes[0].id')
SUBIDA=$(curl -s -X POST "$API/notes/$ID/attachments" -H "x-user-id: ana" \
  -H "content-type: application/json" -d '{"name":"diagrama.png","contentType":"image/png"}' | jq -r .uploadUrl)
curl -s -X PUT "$SUBIDA" -H "content-type: image/png" --data-binary @diagrama.png

# 4. Ver el apunte con su adjunto (URL de descarga temporal)
curl -s "$API/notes/$ID" -H "x-user-id: ana" | jq

# 5. ✅ Aislamiento: otro usuario no ve los apuntes de ana
curl -s "$API/notes" -H "x-user-id: beto"     # {"notes":[]}
```

### Mira tus datos por dentro

```bash
TABLA=$(aws cloudformation describe-stacks --stack-name StudyNotesClass5 \
  --query "Stacks[0].Outputs[?OutputKey=='TableName'].OutputValue" --output text)
aws dynamodb query --table-name "$TABLA" \
  --key-condition-expression "PK = :pk" \
  --expression-attribute-values '{":pk":{"S":"USER#ana"}}'
```

### Limpieza

```bash
npx cdk destroy   # borra tabla, bucket (con sus objetos), Lambda y API
```

## Tarea

1. Agrega `GET /notes?tag=clase1` (pista: piensa si te alcanza un `FilterExpression` o si conviene un GSI).
2. Agrega una regla de ciclo de vida que mueva adjuntos con más de 90 días a S3 Intelligent-Tiering.
3. Pregúntale a tu agente cuánto costaría StudyNotes con 1 000 usuarios activos y **verifica** su cálculo en la calculadora de AWS.

## Referencias

- [Amazon S3: URLs prefirmadas](https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-presigned-url.html)
- [DynamoDB: buenas prácticas de diseño](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/best-practices.html)
- [Elegir una base de datos en AWS](https://aws.amazon.com/getting-started/decision-guides/databases-on-aws-how-to-choose/)
- [Calculadora de precios de AWS](https://calculator.aws/)
