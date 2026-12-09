# PUB `smartylighting/streetlights/1/0/action/{streetlightId}/dim` (dimLight)

_Operation from the Streetlights API 1.0.0 AsyncAPI document._

The application receives this message. Clients send (publish) it to the channel.

- Operation ID: `dimLight`
- Channel: `smartylighting/streetlights/1/0/action/{streetlightId}/dim`
- Available on servers: `production`, `dummy-amqp`

## Channel parameters

**Type:** `object`

| Field | Type | Required | Description | Constraints |
| --- | --- | --- | --- | --- |
| `streetlightId` | string | yes | The ID of the streetlight. | location: `$message.payload#/user/id` |

## Operation bindings

**kafka**

```json
{
  "clientId": "my-app-id"
}
```

## Message

### dimLight (Dim light)

Command a particular streetlight to dim the lights.

- Content type: `application/json`
- Correlation ID: `$message.payload#/sentAt` (Data from message payload used as correlation ID)

**External docs:** [https://www.asyncapi.com/](https://www.asyncapi.com/)

**Tags:** `operation-tag1`, `operation-tag2` (Description 2), `operation-tag3`, `operation-tag4` (Description 4), `operation-tag5`

#### Headers

**Type:** `object`

| Field | Type | Required | Description | Constraints |
| --- | --- | --- | --- | --- |
| `my-app-header` | integer | yes |  | 0 <= value <= 100 |

#### Payload

**Type:** `object`

**Constraints:** no additional properties

| Field | Type | Required | Description | Constraints |
| --- | --- | --- | --- | --- |
| `percentage` | integer |  | Percentage to which the light should be dimmed to. | 0 <= value <= 100; read-only |
| `sentAt` | string |  | Date and time when the message was sent. | format: `date-time` |
| `key` | integer |  |  |  |
| `{^S_}` | string |  |  |  |
| `{^I_}` | integer |  |  |  |

#### Headers example

_This example was generated automatically from the schema._

```json
{
  "my-app-header": 100
}
```

#### Payload example

_This example was generated automatically from the schema._

```json
{
  "percentage": 100,
  "sentAt": "2019-08-24T14:15:22Z",
  "key": 0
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
