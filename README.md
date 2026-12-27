# UniFi Flow Card

<img src="images/icon.png" alt="UniFi Flow Card" height="80">

**[English](#english) · [Deutsch](#deutsch)**

---

## English

Animated schematic of a **UniFi network** for Home Assistant: internet uplinks → gateway → switches → access points.
Same style as the [Heatpump Duo Card](https://github.com/pumabaer/ha-heatpump-flow-card).
**Display only:** tapping opens the details, the card never switches anything.

![Online](images/online.png)

| LTE backup | Light mode |
|---|---|
| ![LTE backup](images/backup.png) | ![Light mode](images/light.png) |

### What the card shows

- **Status:** online, backup active, offline or no data.
- **Internet uplinks:** the dots run on the active uplink, faster with more traffic.
- **Gateway and switches:** CPU, RAM, temperature, PoE power and active ports. Blue ports have a device from the card connected.
- **Access points:** clients inside the circle, below it the channel utilisation for 2.4 and 5 GHz (green below 40 %, orange below 70 %, otherwise red). Grey = no clients, red `!` = disconnected.
- **Throughput per access point** (optional): `↓` and `↑` from the clients' point of view, measured at the switch port. The dots in the cable then run faster with more traffic.
- **Other ports** (optional): throughput of the other devices on each switch.
- **Warning** (optional): an orange badge on the access point shows the satisfaction once it drops below 80 %.
- **Also optional:** threats of the last hour, Wi-Fi networks and freely selectable tiles.

The dots in the cables from the gateway to the switches only mean "connected", not throughput.

Pure SVG + CSS without external libraries, light and dark mode.

<!-- ha-marketplace:exclude-start -->

### Installation

[![Open in the Marketplace of your Home Assistant](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=pumabaer&repository=HA-Unifi-Card&category=plugin)

**Marketplace / HACS:** add `https://github.com/pumabaer/HA-Unifi-Card` as a custom repository (type *Dashboard*) and install it.

The Marketplace needs a connection to GitHub as long as this repository is not listed in its catalogue.

**Manual:** copy `dist/unifi-flow-card.js` to `/config/www/` and add it as a dashboard resource (`/local/unifi-flow-card.js`, *JavaScript module*).

<!-- ha-marketplace:exclude-end -->

### Configuration

Add the *UniFi Flow Card* to a dashboard. It finds the UniFi devices by itself and assigns each access point to its switch. Everything can be changed afterwards in the visual editor, no YAML needed. **Set up automatically** repeats the search and replaces the settings of the card.

![Editor](images/editor.png)

The search uses these integrations:

- [UniFi Network+](https://github.com/42bios/unifi-network-plus) (required for switches, access points and their cabling)
- [UniFi Network](https://www.home-assistant.io/integrations/unifi/) (state, temperature, clients per Wi-Fi network)
- [UniFi Gateway](https://github.com/LayerTM/unifi-ucg-fiber-ha) (internet status, failover, second uplink, threats)

Only enabled entities are considered. Everything else can be entered by hand in the editor, including entities of other integrations.

The same in YAML:

```yaml
type: custom:unifi-flow-card
title: Network
entities:
  download: sensor.wan_download
  upload: sensor.wan_upload
  latency: sensor.wan_latency
  clients: sensor.connected_clients
  internet: binary_sensor.gateway_internet
  failover: binary_sensor.gateway_wan_failover_active
  threats: sensor.gateway_threats_last_hour
wans:
  - name: INTERNET · WAN
    link: binary_sensor.wan_link
    info: sensor.internet_provider
    availability: sensor.wan_availability
  - name: LTE · WAN2
    short: LTE
    backup: true
    link: binary_sensor.wan2_link
    latency: sensor.wan2_latency
wlans:
  - {entity: switch.wlan_home, clients: sensor.home_clients, name: Home}
gateway:
  name: Gateway
  prefix: gateway
  temp: sensor.gateway_temperature
  firmware: update.gateway_firmware
  ports: 11
  used_ports: [9]
switches:
  - name: Basement switch
    model: 16 PoE
    prefix: switch_basement
    ports: 16
    state: sensor.switch_basement_state
    temp: sensor.switch_basement_temperature
    aps:
      - {name: Living room, prefix: living_room, port: switch_basement_ap_living_room, state: sensor.ap_living_room_state}
tiles:
  - {entity: sensor.monthly_data_usage, name: Data this month}
```

#### Options

| Option | Meaning |
|---|---|
| `title` | Heading (default: "Network") |
| `entities` | `download`, `upload`, `latency`, `clients`, `internet`, `failover`, `threats` |
| `wans` | At most two uplinks: `name`, `link`, `info`, `availability`, `latency` (only visible on the standby uplink), `active` (optional), `backup: true`, `short` (name in the status) |
| `wlans` | Up to four: `entity`, `name`, `clients` (optional) |
| `gateway` | `name`, `prefix`, `temp`, `firmware`, `ports`, `used_ports` |
| `switches` | Ideally up to four: `name`, `model`, `prefix`, `ports`, `used_ports`, `state`, `temp`, `aps`, `port_list`. The access points spread over the rows by themselves |
| `tiles` | `entity` or `entities` (list), plus `name`, `unit` (turns off the conversion), `decimals`; `sum: true` adds up the list |
| `rate_unit` | Unit of all data rates: `MB/s` (default) or `Mbit/s`. Other sensor units are converted |
| `show_ports` | `false` hides the lists of the other ports |
| `temp_warn` | From this switch temperature on the value turns orange (default: 70) |
| `satisfaction_warn` | Below this satisfaction (in %) the badge appears on the access point (default: 80) |
| `hold` | For this many seconds the last value stays if an entity drops out briefly or a switch port reports exactly 0 in both directions (default: 180) |
| `language` | `de` or `en` (default: language of Home Assistant) |

**Active uplink:** `active` of the uplinks counts first, then `entities.failover`. Without both, the backup counts as active once the main uplink is disconnected and the backup is connected.

#### Other ports (optional)

Below the schematic the card lists the ports without an access point for each switch, with `↓` and `↑` from the point of view of the connected device. Empty ports are hidden. From 1 MB/s the port lights up brightly on the switch, also for access points.

*UniFi Network+* disables these sensors by default. Enable *download*, *upload* and *link speed* for each port, then run the automatic setup. In YAML:

```yaml
switches:
  - name: Basement switch
    prefix: switch_basement
    port_list:
      - { port: 6, prefix: switch_basement_port_6 }              # name comes from the connected device
      - { port: 7, prefix: switch_basement_port_7, name: NAS }
```

Instead of `prefix` you can set `download`, `upload` and `link` as single entities. The direction is swapped at the switch port: `download` takes the *upload* sensor.

#### Entities from `prefix`

`prefix` saves typing. It expands to the **German** entity names of *UniFi Network+*; every single setting overrides it. With entity names in another language, set the keys directly:

| Device | `prefix: x` becomes |
|---|---|
| `gateway` | `cpu`: `sensor.x_cpu`, `ram`: `sensor.x_arbeitsspeicher` |
| `switches` | `uplink`: `sensor.x_uplink`, `active_ports`: `sensor.x_aktive_ports`, `poe`: `sensor.x_poe_leistung` |
| `aps` | `uplink`: `sensor.x_uplink`, `clients`: `sensor.x_clients`, `band24`: `sensor.x_wifi0_kanalauslastung`, `band5`: `sensor.x_wifi1_kanalauslastung`, `satisfaction`: `sensor.x_zufriedenheit` |
| `aps`, from `port: y` | `download`: `sensor.y_upload`, `upload`: `sensor.y_download` |

`port` is the switch port the access point is connected to. *UniFi Network+* names the direction there from the switch's point of view, that is why the two sensors are swapped. They are disabled by default in the integration and have to be enabled first. `download` and `upload` can also be set directly, then nothing is swapped.

The used port comes from the `port` attribute of the uplink sensor. Further ports can be coloured with `used_ports`.

---

## Deutsch

Animiertes Schema eines **UniFi-Netzwerks** für Home Assistant: Internetleitungen → Gateway → Switches → Access Points.
Gleicher Stil wie die [Heatpump Duo Card](https://github.com/pumabaer/ha-heatpump-flow-card).
**Reine Anzeige:** Antippen öffnet die Details, die Karte schaltet nichts.

![Online](images/online.png)

| LTE-Backup | Helles Design |
|---|---|
| ![LTE-Backup](images/backup.png) | ![Helles Design](images/light.png) |

### Was die Karte zeigt

- **Status:** Online, Backup aktiv, Offline oder Keine Daten.
- **Internetleitungen:** Die Punkte laufen auf der aktiven Leitung, umso schneller, je höher der Durchsatz ist.
- **Gateway und Switches:** CPU, RAM, Temperatur, PoE-Leistung und aktive Ports. Blau sind die Ports, an denen ein Gerät aus der Karte hängt.
- **Access Points:** Clients im Kreis, darunter die Kanalauslastung für 2,4 und 5 GHz (grün unter 40 %, orange unter 70 %, sonst rot). Grau = keine Clients, rotes `!` = getrennt.
- **Durchsatz je Access Point** (optional): `↓` und `↑` aus Sicht der Clients, gemessen am Switch-Port. Die Punkte im Kabel laufen dann umso schneller, je mehr übertragen wird.
- **Weitere Ports** (optional): Durchsatz der übrigen Geräte an jedem Switch.
- **Warnung** (optional): Ein oranges Schild am Access Point zeigt die Zufriedenheit, wenn sie unter 80 % fällt.
- **Ebenfalls optional:** Angriffe der letzten Stunde, WLANs und frei wählbare Kacheln.

Die Punkte in den Kabeln vom Gateway zu den Switches bedeuten nur „verbunden“, nicht Durchsatz.

Reines SVG + CSS ohne externe Bibliotheken, Hell- und Dunkelmodus.

<!-- ha-marketplace:exclude-start -->

### Installation

[![Im Marketplace deines Home Assistant öffnen](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=pumabaer&repository=HA-Unifi-Card&category=plugin)

**Marketplace / HACS:** `https://github.com/pumabaer/HA-Unifi-Card` als benutzerdefiniertes Repository (Typ *Dashboard*) hinzufügen und installieren.

Der Marketplace braucht eine Verbindung zu GitHub, solange dieses Repository nicht im Katalog steht.

**Manuell:** `dist/unifi-flow-card.js` nach `/config/www/` kopieren und als Dashboard-Ressource (`/local/unifi-flow-card.js`, *JavaScript-Modul*) eintragen.

<!-- ha-marketplace:exclude-end -->

### Konfiguration

Karte *UniFi Flow Card* im Dashboard hinzufügen. Sie sucht die UniFi-Geräte selbst und ordnet jeden Access Point seinem Switch zu. Ändern lässt sich danach alles im Karteneditor, auch ohne YAML. **Automatisch einrichten** startet die Suche neu und ersetzt dabei die Einstellungen der Karte.

![Editor](images/editor.png)

Die Suche nutzt diese Integrationen:

- [UniFi Network+](https://github.com/42bios/unifi-network-plus) (nötig für Switches, Access Points und deren Verkabelung)
- [UniFi Network](https://www.home-assistant.io/integrations/unifi/) (Zustand, Temperatur, Clients je WLAN)
- [UniFi Gateway](https://github.com/LayerTM/unifi-ucg-fiber-ha) (Internetstatus, Failover, zweite Leitung, Angriffe)

Berücksichtigt werden nur aktivierte Entitäten. Alles andere lässt sich im Editor von Hand eintragen, auch mit Entitäten anderer Integrationen.

Dasselbe in YAML:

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
    latency: sensor.wan2_latency
wlans:
  - {entity: switch.wlan_zuhause, clients: sensor.zuhause_clients, name: Zuhause}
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
      - {name: Wohnzimmer, prefix: wohnzimmer, port: switch_keller_ap_wohnzimmer, state: sensor.ap_wohnzimmer_state}
tiles:
  - {entity: sensor.monatliches_datenvolumen, name: Volumen Monat}
```

#### Optionen

| Option | Bedeutung |
|---|---|
| `title` | Überschrift (Standard: „Netzwerk“) |
| `entities` | `download`, `upload`, `latency`, `clients`, `internet`, `failover`, `threats` |
| `wans` | Höchstens zwei Leitungen: `name`, `link`, `info`, `availability`, `latency` (nur an der Leitung in Bereitschaft sichtbar), `active` (optional), `backup: true`, `short` (Name im Status) |
| `wlans` | Bis zu vier: `entity`, `name`, `clients` (optional) |
| `gateway` | `name`, `prefix`, `temp`, `firmware`, `ports`, `used_ports` |
| `switches` | Am besten bis zu vier: `name`, `model`, `prefix`, `ports`, `used_ports`, `state`, `temp`, `aps`, `port_list`. Die Access Points verteilen sich von selbst auf Reihen |
| `tiles` | `entity` oder `entities` (Liste), dazu `name`, `unit` (schaltet die Umrechnung ab), `decimals`; `sum: true` addiert die Liste |
| `rate_unit` | Einheit aller Datenraten: `MB/s` (Standard) oder `Mbit/s`. Andere Einheiten der Sensoren werden umgerechnet |
| `show_ports` | `false` blendet die Listen der weiteren Ports aus |
| `temp_warn` | Ab dieser Switch-Temperatur wird der Wert orange (Standard: 70) |
| `satisfaction_warn` | Unter dieser Zufriedenheit (in %) erscheint das Schild am Access Point (Standard: 80) |
| `hold` | So viele Sekunden bleibt der letzte Wert stehen, wenn eine Entität kurz ausfällt oder ein Switch-Port für beide Richtungen genau 0 meldet (Standard: 180) |
| `language` | `de` oder `en` (Standard: Sprache von Home Assistant) |

**Aktive Leitung:** Zuerst zählt `active` der Leitungen, dann `entities.failover`. Fehlt beides, gilt das Backup als aktiv, sobald die Hauptleitung getrennt und das Backup verbunden ist.

#### Weitere Ports (optional)

Unter dem Schema listet die Karte je Switch die Ports ohne Access Point mit `↓` und `↑` aus Sicht des angeschlossenen Geräts. Leere Ports sind ausgeblendet. Ab 1 MB/s leuchtet das Kästchen des Ports am Switch hell, auch bei Access Points.

Die Sensoren sind in UniFi Network+ ab Werk deaktiviert. Aktiviere je Port *Download*, *Upload* und *Verbindungsgeschwindigkeit* und richte die Karte dann automatisch ein. In YAML:

```yaml
switches:
  - name: Switch Keller
    prefix: switch_keller
    port_list:
      - { port: 6, prefix: switch_keller_port_6 }              # Name kommt vom angeschlossenen Gerät
      - { port: 7, prefix: switch_keller_port_7, name: NAS }
```

Statt `prefix` gehen auch `download`, `upload` und `link` als einzelne Entitäten. Am Switch-Port ist die Richtung vertauscht: `download` bekommt den Sensor *Upload*.

#### Entitäten aus `prefix`

`prefix` erspart Tipparbeit. Es ergänzt die deutschen Entitätsnamen der Integration *UniFi Network+*; jede einzelne Angabe überschreibt sie:

| Gerät | Aus `prefix: x` wird |
|---|---|
| `gateway` | `cpu`: `sensor.x_cpu`, `ram`: `sensor.x_arbeitsspeicher` |
| `switches` | `uplink`: `sensor.x_uplink`, `active_ports`: `sensor.x_aktive_ports`, `poe`: `sensor.x_poe_leistung` |
| `aps` | `uplink`: `sensor.x_uplink`, `clients`: `sensor.x_clients`, `band24`: `sensor.x_wifi0_kanalauslastung`, `band5`: `sensor.x_wifi1_kanalauslastung`, `satisfaction`: `sensor.x_zufriedenheit` |
| `aps`, aus `port: y` | `download`: `sensor.y_upload`, `upload`: `sensor.y_download` |

`port` ist der Switch-Port, an dem der Access Point hängt. *UniFi Network+* benennt die Richtung dort aus Sicht des Switches, deshalb sind die beiden Sensoren vertauscht. Sie sind in der Integration ab Werk deaktiviert und müssen erst aktiviert werden. `download` und `upload` lassen sich auch direkt angeben, dann wird nichts vertauscht.

Der belegte Port kommt aus dem Attribut `port` des Uplink-Sensors. Weitere Ports lassen sich mit `used_ports` einfärben.
