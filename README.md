# UniFi Flow Card

**[Deutsch](#deutsch) · [English](#english)**

![Online](images/online.png)

| LTE-Backup | Hell / Light |
|---|---|
| ![Backup](images/backup.png) | ![Light](images/light.png) |

## Deutsch

UniFi-Netzwerk als animiertes Schema für Home Assistant: Internetleitungen → Gateway → Switches → Access Points.
Gleicher Stil wie die [Heatpump Duo Card](https://github.com/pumabaer/ha-heatpump-flow-card).
**Reine Anzeige:** Antippen öffnet die Details, die Karte schaltet nichts.

### Was die Karte zeigt

- **Status:** Online, Backup aktiv, Offline oder Keine Daten.
- **Internetleitungen:** Die Punkte laufen auf der aktiven Leitung, umso schneller, je höher der Durchsatz ist.
- **Gateway und Switches:** CPU, RAM, Temperatur, PoE-Leistung und aktive Ports. Blau sind die Ports, an denen ein Gerät aus der Karte hängt.
- **Access Points:** Clients im Kreis, darunter die Kanalauslastung für 2,4 und 5 GHz (grün unter 40 %, orange unter 70 %, sonst rot). Grau = keine Clients, rotes `!` = getrennt.
- **Optional:** Angriffe der letzten Stunde, WLANs und frei wählbare Kacheln.

Die Punkte in den LAN-Kabeln bedeuten nur „verbunden“, nicht Durchsatz.

### Installation

**HACS:** `https://github.com/pumabaer/HA-Unifi-Card` als benutzerdefiniertes Repository (Typ *Dashboard*) hinzufügen und installieren.

**Manuell:** `dist/unifi-flow-card.js` nach `/config/www/` kopieren und `/local/unifi-flow-card.js` als Ressource (*JavaScript-Modul*) eintragen.

### Konfiguration

```yaml
type: custom:unifi-flow-card
title: Netzwerk
entities:
  download: sensor.wan_download
  upload: sensor.wan_upload
  latency: sensor.wan_latenz
  clients: sensor.verbundene_clients
  internet: binary_sensor.gateway_internet
  failover: binary_sensor.gateway_wan_failover_active
  threats: sensor.gateway_threats_last_hour
wans:
  - name: INTERNET · WAN
    link: binary_sensor.wan_link
    info: sensor.internetanbieter
    availability: sensor.wan_verfugbarkeit
  - name: LTE · WAN2
    short: LTE
    backup: true
    link: binary_sensor.wan2_link
wlans:
  - {entity: switch.wlan_zuhause, name: Zuhause}
gateway:
  name: Gateway
  prefix: gateway
  temp: sensor.gateway_temperatur
  firmware: update.gateway_firmware
  ports: 11
  used_ports: [9]
switches:
  - name: Switch Keller
    model: 16 PoE
    prefix: switch_keller
    ports: 16
    state: sensor.switch_keller_state
    temp: sensor.switch_keller_temperature
    aps:
      - {name: Wohnzimmer, prefix: wohnzimmer, state: sensor.ap_wohnzimmer_state}
tiles:
  - {entity: sensor.monatliches_datenvolumen, name: Volumen Monat}
```

`prefix` erspart Tipparbeit. Es ergänzt die deutschen Entitätsnamen der Integration *UniFi Network+*; jede einzelne Angabe überschreibt sie:

| Gerät | Aus `prefix: x` wird |
|---|---|
| `gateway` | `cpu`: `sensor.x_cpu`, `ram`: `sensor.x_arbeitsspeicher` |
| `switches` | `uplink`: `sensor.x_uplink`, `active_ports`: `sensor.x_aktive_ports`, `poe`: `sensor.x_poe_leistung` |
| `aps` | `uplink`: `sensor.x_uplink`, `clients`: `sensor.x_clients`, `band24`: `sensor.x_wifi0_kanalauslastung`, `band5`: `sensor.x_wifi1_kanalauslastung` |

Der belegte Port kommt aus dem Attribut `port` des Uplink-Sensors. Weitere Ports lassen sich mit `used_ports` einfärben.

| Option | Bedeutung |
|---|---|
| `wans` | Höchstens zwei Leitungen: `name`, `link`, `info`, `availability`, `active` (optional), `backup: true`, `short` (Name im Status) |
| `switches` | Am besten bis zu vier. Die Access Points verteilen sich von selbst auf Reihen |
| `tiles` | `entity` oder `entities` (Liste), dazu `name`, `unit`, `decimals`; `sum: true` addiert die Liste |
| `temp_warn` | Ab dieser Switch-Temperatur wird der Wert orange (Standard: 70) |
| `hold` | So viele Sekunden bleibt der letzte Wert stehen, wenn eine Entität kurz ausfällt (Standard: 180) |
| `language` | `de` oder `en` (Standard: Sprache von Home Assistant) |

**Aktive Leitung:** Zuerst zählt `active` der Leitungen, dann `entities.failover`. Fehlt beides, gilt das Backup als aktiv, sobald die Hauptleitung getrennt und das Backup verbunden ist.

## English

Animated UniFi network schematic for Home Assistant: internet uplinks → gateway → switches → access points.
Display only: tapping opens the entity details, the card never switches anything.

Install it through HACS as a custom repository (type *Dashboard*), or copy `dist/unifi-flow-card.js` to `/config/www/` and add it as a JavaScript module resource.
See the YAML example above. `prefix` expands to the **German** entity names of *UniFi Network+*; with other names set `cpu`, `ram`, `uplink`, `active_ports`, `poe`, `clients`, `band24` and `band5` directly.
Dots in the LAN cables only mean "connected"; the speed on the internet uplink follows the real throughput.
