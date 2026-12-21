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
- **Durchsatz je Access Point (optional):** `↓` und `↑` aus Sicht der Clients, gemessen am Switch-Port. Die Punkte im Kabel laufen dann umso schneller, je mehr übertragen wird.
- **Warnung (optional):** Ein oranges Schild am Access Point zeigt die Zufriedenheit, wenn sie unter 80 % fällt.
- **Optional:** Angriffe der letzten Stunde, WLANs und frei wählbare Kacheln.

Die Punkte in den Kabeln vom Gateway zu den Switches bedeuten nur „verbunden“, nicht Durchsatz.

### Installation

**HACS:** `https://github.com/pumabaer/HA-Unifi-Card` als benutzerdefiniertes Repository (Typ *Dashboard*) hinzufügen und installieren.

**Manuell:** `dist/unifi-flow-card.js` nach `/config/www/` kopieren und `/local/unifi-flow-card.js` als Ressource (*JavaScript-Modul*) eintragen.

### Einrichtung

Karte *UniFi Flow Card* im Dashboard hinzufügen. Sie sucht die UniFi-Geräte selbst und ordnet jeden Access Point seinem Switch zu. Ändern lässt sich danach alles im Karteneditor, auch ohne YAML. **Automatisch einrichten** startet die Suche neu und ersetzt dabei die Einstellungen der Karte.

![Editor](images/editor.png)

Die Suche nutzt diese Integrationen:

- [UniFi Network+](https://github.com/42bios/unifi-network-plus) (nötig für Switches, Access Points und deren Verkabelung)
- [UniFi Network](https://www.home-assistant.io/integrations/unifi/) (Zustand, Temperatur, Clients je WLAN)
- [UniFi Gateway](https://github.com/LayerTM/unifi-ucg-fiber-ha) (Internetstatus, Failover, zweite Leitung, Angriffe)

Berücksichtigt werden nur aktivierte Entitäten. Alles andere lässt sich im Editor von Hand eintragen, auch mit Entitäten anderer Integrationen.

### Weitere Ports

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

### Konfiguration in YAML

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

`prefix` erspart Tipparbeit. Es ergänzt die deutschen Entitätsnamen der Integration *UniFi Network+*; jede einzelne Angabe überschreibt sie:

| Gerät | Aus `prefix: x` wird |
|---|---|
| `gateway` | `cpu`: `sensor.x_cpu`, `ram`: `sensor.x_arbeitsspeicher` |
| `switches` | `uplink`: `sensor.x_uplink`, `active_ports`: `sensor.x_aktive_ports`, `poe`: `sensor.x_poe_leistung` |
| `aps` | `uplink`: `sensor.x_uplink`, `clients`: `sensor.x_clients`, `band24`: `sensor.x_wifi0_kanalauslastung`, `band5`: `sensor.x_wifi1_kanalauslastung`, `satisfaction`: `sensor.x_zufriedenheit` |
| `aps`, aus `port: y` | `download`: `sensor.y_upload`, `upload`: `sensor.y_download` |

`port` ist der Switch-Port, an dem der Access Point hängt. *UniFi Network+* benennt die Richtung dort aus Sicht des Switches, deshalb sind die beiden Sensoren vertauscht. Sie sind in der Integration ab Werk deaktiviert und müssen erst aktiviert werden. `download` und `upload` lassen sich auch direkt angeben, dann wird nichts vertauscht.

Der belegte Port kommt aus dem Attribut `port` des Uplink-Sensors. Weitere Ports lassen sich mit `used_ports` einfärben.

| Option | Bedeutung |
|---|---|
| `wans` | Höchstens zwei Leitungen: `name`, `link`, `info`, `availability`, `latency` (nur an der Leitung in Bereitschaft sichtbar), `active` (optional), `backup: true`, `short` (Name im Status) |
| `wlans` | Bis zu vier: `entity`, `name`, `clients` (optional) |
| `switches` | Am besten bis zu vier. Die Access Points verteilen sich von selbst auf Reihen |
| `tiles` | `entity` oder `entities` (Liste), dazu `name`, `unit` (schaltet die Umrechnung ab), `decimals`; `sum: true` addiert die Liste |
| `rate_unit` | Einheit aller Datenraten: `MB/s` (Standard) oder `Mbit/s`. Andere Einheiten der Sensoren werden umgerechnet |
| `show_ports` | `false` blendet die Listen der weiteren Ports aus |
| `temp_warn` | Ab dieser Switch-Temperatur wird der Wert orange (Standard: 70) |
| `satisfaction_warn` | Unter dieser Zufriedenheit (in %) erscheint das Schild am Access Point (Standard: 80) |
| `hold` | So viele Sekunden bleibt der letzte Wert stehen, wenn eine Entität kurz ausfällt oder ein Switch-Port für beide Richtungen genau 0 meldet (Standard: 180) |
| `language` | `de` oder `en` (Standard: Sprache von Home Assistant) |

**Aktive Leitung:** Zuerst zählt `active` der Leitungen, dann `entities.failover`. Fehlt beides, gilt das Backup als aktiv, sobald die Hauptleitung getrennt und das Backup verbunden ist.

## English

Animated UniFi network schematic for Home Assistant: internet uplinks → gateway → switches → access points.
Display only: tapping opens the entity details, the card never switches anything.

Install it through HACS as a custom repository (type *Dashboard*), or copy `dist/unifi-flow-card.js` to `/config/www/` and add it as a JavaScript module resource.
Then add the *UniFi Flow Card* to a dashboard: it finds the UniFi devices by itself (best with *UniFi Network+*, plus *UniFi Network* and *UniFi Gateway*) and everything can be changed in the visual editor. Data rates are shown in MB/s, or set `rate_unit: Mbit/s`.
For YAML see the example above. `prefix` expands to the **German** entity names of *UniFi Network+*; with other names set `cpu`, `ram`, `uplink`, `active_ports`, `poe`, `clients`, `band24`, `band5` and `satisfaction` directly.
For throughput per access point set `port` (the switch port it hangs on, swapped to the clients' point of view) or `download` and `upload` directly.
Dots on the internet uplink and in access point cables with throughput run faster with more traffic; elsewhere they only mean "connected".
