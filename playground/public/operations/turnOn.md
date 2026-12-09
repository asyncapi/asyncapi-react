# PUB `smartylighting/streetlights/1/0/action/{streetlightId}/turn/on` (turnOn)

_Operation from the Streetlights API 1.0.0 AsyncAPI document._

The application receives this message. Clients send (publish) it to the channel.

- Operation ID: `turnOn`
- Channel: `smartylighting/streetlights/1/0/action/{streetlightId}/turn/on`
- Available on servers: `production`, `dummy-amqp`

**External docs:** [Find more info here](https://example.com)

## Channel parameters

**Type:** `object`

| Field | Type | Required | Description | Constraints |
| --- | --- | --- | --- | --- |
| `streetlightId` | string | yes | The ID of the streetlight. | location: `$message.payload#/user/id` |

## Additional security requirements

- `oauth2`: Flows to support OAuth 2.0
    - Required scopes: `streetlights:on`
    - Implicit flow
        - Authorization URL: https://authserver.example/auth
        - Scopes: `streetlights:on` (Ability to switch lights on), `streetlights:off` (Ability to switch lights off), `streetlights:dim` (Ability to dim the lights)
    - Password flow
        - Token URL: https://authserver.example/token
        - Scopes: `streetlights:on` (Ability to switch lights on), `streetlights:off` (Ability to switch lights off), `streetlights:dim` (Ability to dim the lights)
    - Client credentials flow
        - Token URL: https://authserver.example/token
        - Scopes: `streetlights:on` (Ability to switch lights on), `streetlights:off` (Ability to switch lights off), `streetlights:dim` (Ability to dim the lights)
    - Authorization code flow
        - Authorization URL: https://authserver.example/auth
        - Token URL: https://authserver.example/token
        - Refresh URL: https://authserver.example/refresh
        - Scopes: `streetlights:on` (Ability to switch lights on), `streetlights:off` (Ability to switch lights off), `streetlights:dim` (Ability to dim the lights)

## Operation bindings

**kafka**

```json
{
  "clientId": "my-app-id"
}
```

## Message

### turnOnOff (Turn on/off)

Command a particular streetlight to turn the lights on or off.

- Content type: `application/json`

#### Headers

**Type:** `object`

| Field | Type | Required | Description | Constraints |
| --- | --- | --- | --- | --- |
| `Etag` | string |  | The RFC7232 ETag header field in a response provides the current entity- tag for the selected resource. An entity-tag is an opaque identifier for different versions of a resource over time, regardless whether multiple versions are valid at the same time. An entity-tag consists of an opaque quoted string, possibly prefixed by a weakness indicator. |  |
| `Cache-Control` | string |  | The Cache-Control HTTP header holds directives (instructions) for caching in request. |  |
| `x-parser-schema-id` | any |  |  |  |

#### Payload

**Type:** `object`

| Field | Type | Required | Description | Constraints |
| --- | --- | --- | --- | --- |
| `command` | string |  | Whether to turn on or off the light. | one of: `"on"`, `"off"` |
| `sentAt` | string |  | Date and time when the message was sent. | format: `date-time` |
| `arrayRank` | object |  |  |  |
| `arrayRank.valueRank` | integer oneOf |  | This Attribute indicates whether the val Attribute of the datapoint is an array and how many dimensions the array has. | default: `-1` |
| `arrayRank.valueRank.oneOf[0]` | number |  | Scalar: The value is not an array. | const: `-1` |
| `arrayRank.valueRank.oneOf[1]` | number |  | OneOrMoreDimensions: The value is an array with one or more dimensions. | const: `0` |
| `arrayRank.valueRank.oneOf[2]` | number |  | OneDimension: The value is an array with one dimension. | const: `1` |
| `arrayRank.valueRank.oneOf[3]` | number |  | The value is an array with two dimensions. | const: `2` |
| `arrayRank.arrayDimensions` | array<integer> |  |  |  |
| `arrayRank.arrayDimensions[]` | integer |  |  | 0 <= value |
| `*` | string |  |  |  |

#### Headers example

_This example was generated automatically from the schema._

```json
{
  "Etag": "411a",
  "Cache-Control": "no-cache, no-store, must-revalidate"
}
```

#### Payload example

_This example was generated automatically from the schema._

```json
{
  "command": "on",
  "sentAt": "2019-08-24T14:15:22Z",
  "arrayRank": {
    "valueRank": 2,
    "arrayDimensions": [
      3,
      5
    ]
  },
  "property1": "string",
  "property2": "string"
}
```

## Servers

### `production`

- URL: `api.streetlights.smartylighting.com:{port}`
- Protocol: mqtt

Private server that requires authorization.
Once the socket is open you can subscribe to private-data channels by sending an authenticated subscribe request message.

The API client must request an authentication "token" via the following REST API endpoint "GetWebSocketsToken" to connect to WebSockets Private endpoints. For more details read https://support.kraken.com/hc/en-us/articles/360034437672-How-to-retrieve-a-WebSocket-authentication-token-Example-code-in-Python-3

The resulting token must be provided in the "token" field of any new private WebSocket feed subscription: 
\`\`\`json
{
  "event": "subscribe",
  "subscription":
  {
    "name": "ownTrades",
    "token": "WW91ciBhdXRoZW50aWNhdGlvbiB0b2tlbiBnb2VzIGhlcmUu"
  }
}
\`\`\`

\`\`\`elixir
defmodule Hello do
  def world do
    IO.puts("hello")
  end
end
\`\`\`

#### URL variables

**Type:** `object`

| Field | Type | Required | Description | Constraints |
| --- | --- | --- | --- | --- |
| `port` | string | yes | Secure connection (TLS) is available through port 8883. | one of: `"1883"`, `"8883"`; default: `"1883"` |

#### Security

Any one of the following options is accepted:

**Option 1**

- `apiKey`: Provide your API key as the user and leave the password empty.
    - In: user

**Option 2**

- `oauth2`: Flows to support OAuth 2.0
    - Required scopes: `streetlights:on`, `streetlights:off`, `streetlights:dim`
    - Implicit flow
        - Authorization URL: https://authserver.example/auth
        - Scopes: `streetlights:on` (Ability to switch lights on), `streetlights:off` (Ability to switch lights off), `streetlights:dim` (Ability to dim the lights)
    - Password flow
        - Token URL: https://authserver.example/token
        - Scopes: `streetlights:on` (Ability to switch lights on), `streetlights:off` (Ability to switch lights off), `streetlights:dim` (Ability to dim the lights)
    - Client credentials flow
        - Token URL: https://authserver.example/token
        - Scopes: `streetlights:on` (Ability to switch lights on), `streetlights:off` (Ability to switch lights off), `streetlights:dim` (Ability to dim the lights)
    - Authorization code flow
        - Authorization URL: https://authserver.example/auth
        - Token URL: https://authserver.example/token
        - Refresh URL: https://authserver.example/refresh
        - Scopes: `streetlights:on` (Ability to switch lights on), `streetlights:off` (Ability to switch lights off), `streetlights:dim` (Ability to dim the lights)

**Option 3**

- `openIdConnect`
    - OpenID Connect URL: https://authserver.example/.well-known

**Tags:** `env:production`

### `dummy-amqp`

- URL: `amqp://localhost:{port}`
- Protocol: amqp 0.9.1

dummy AMQP broker

#### URL variables

**Type:** `object`

| Field | Type | Required | Description | Constraints |
| --- | --- | --- | --- | --- |
| `port` | string | yes |  | one of: `"15672"`, `"5672"` |
