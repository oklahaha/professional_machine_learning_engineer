# CCNA deck and study notes

## Study-Notes comparison · 2026-12-27

The 37 section pages match the section numbers and slide counts of **208 technical PDFs, 1,861 pages**
in `Cisco-CCNA-200-301/Study-Notes`. The eight archives contain duplicate PDFs. The six-page Packet
Tracer installation FAQ and the sample v1.1 study calendar are setup material. The guide follows
[Cisco’s v2.0 objectives](https://learningcontent.cisco.com/documents/marketing/exam-topics/200-301_CCNA_v2.0_Exam_Topics_PDF.pdf).
All 29 objectives have linked notes. The deck keeps 130 optional cards in Extra.

I compared extracted slide text, lesson titles, section headings and card prompts and answers,
then checked selected diagrams, commands and disputed claims. Seven one-page lab PDFs have little
extractable text. The count checks establish section coverage. They cannot establish that every
diagram, lab step or incidental fact is reproduced. The CLI examples are illustrative and have
not been tested on Cisco equipment or in Packet Tracer.

- **999 cards** include all 814 Anki cards and 185 authored cards. The 100 new cards cover 35 sections.
  Sections 19 and 35 retain their optional course material. The 899 existing IDs, prompts, pictures,
  units and domains survived regeneration. The generator also filled in the existing topic suffix
  on the 85 older authored cards’ tags.
- The extractor’s `REVIEW` table adds context or corrections to 56 imported cards, with the original
  answer labelled below. Twelve authored answers changed without editing their prompts.
- The 38 revised pages gained 26 section self-test questions and three guide cases. Start with
  the cases to practise tracing a missing VLAN, a return route and an HTTPS refusal.

| Study-Notes lessons or sections | What to practise | Additional reference |
|---|---|---|
| 03–12 | Follow MAC, IP and TTL across hops, calculate aligned subnets, distinguish DNS NODATA from truncation | [DNS over TCP](https://www.rfc-editor.org/rfc/rfc9210.html), [SMTP address resolution](https://www.rfc-editor.org/rfc/rfc5321.html#section-5.1) |
| 13–14, 18 | Compare PAUSE and CRC counters, vary the ping source and interpret a missing TCP reply | [Ethernet flow control](https://www.cisco.com/c/en/us/td/docs/switches/lan/c9000/lyr2-fwd/flowcontrol-stormcontrol/flow-control-and-storm-control-configuration-guide/configure-flow-control.pdf), [extended ping](https://www.cisco.com/c/en/us/support/docs/ip/routing-information-protocol-rip/13730-ext-ping-trace.html) |
| 15, 33 | Check SFTP client prerequisites, image integrity, AAA lists and platform-specific RSA requirements | [Catalyst 9300 SFTP](https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-16/configuration_guide/sec/b_1716_sec_9300_cg.pdf#page=357), [SSH on IOS XE](https://www.cisco.com/c/en/us/td/docs/routers/ios/config/17-x/sec-vpn/b-security-vpn/m_sec-secure-shell-v2-0.html) |
| 16–17, 19–20 | Match the prefix before comparing AD, distinguish DBD from LSU and verify OSPFv3 adjacencies separately from routes | [Route selection](https://www.cisco.com/c/en/us/support/docs/ip/border-gateway-protocol-bgp/15986-admin-distance.html), [OSPFv2](https://www.rfc-editor.org/rfc/rfc2328.html), [OSPFv3 address families](https://www.cisco.com/c/en/us/td/docs/routers/ios-xe/ip-routing/b-ip-routing/m_ip6-route-ospfv3-add-fam-xe.html) |
| 21–22, 25-08, 25-17, 26 | Read trunk lists, SVI autostate and LACP flags. Trace a learned MAC on the VLAN’s forwarding tree | [Rapid STP](https://www.cisco.com/c/en/us/support/docs/lan-switching/spanning-tree-protocol/24062-146.html), [EtherChannel output](https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst6500/ios/15-4SY/config_guide/sup6T/15_3_sy_swcg_6T/etherchannel.pdf#page=16) |
| 23, 27 | Follow a relay address, lease renewal, Option 82 and the separate DAI trust decision | [DHCPv4](https://www.rfc-editor.org/rfc/rfc2131.html#section-4.4.5), [Cisco relay and snooping](https://www.cisco.com/c/en/us/support/docs/switches/catalyst-9600-series-switches/225929-dhcp-snooping-interactions-with-giaddr.html) |
| 07, 24, 30 | Distinguish VRRP virtual IPs and MACs, TTL and multicast scope, SLAAC prefix and router lifetimes | [VRRPv3](https://www.rfc-editor.org/rfc/rfc9568.html), [IPv6 ND](https://www.rfc-editor.org/rfc/rfc4861.html), [SLAAC](https://www.rfc-editor.org/rfc/rfc4862.html) |
| 28-04, 28-05, 29 | Place an ACL in the actual packet direction, check TCP and UDP DNS and follow PAT replies | [IOS XE ACL logging](https://www.cisco.com/c/en/us/td/docs/routers/ncs4200/configuration/guide/security/17-1-1/b-sec-data-acl-17-1-1-ncs4200.pdf#page=27), [NAT](https://www.cisco.com/c/en/us/td/docs/switches/lan/c9000/lyr3-fwd/nat/nat-configuration-guide/nat.html) |
| 31–32 | Distinguish ESP from NAT-T, and signing from encryption | [IKEv1](https://www.cisco.com/c/en/us/support/docs/security-vpn/ipsec-negotiation-ike-protocols/217432-understand-ipsec-ikev1-protocol.html), [AH header coverage](https://www.rfc-editor.org/rfc/rfc4302.html) |
| 34–37 | Interpret syslog severity, LLQ during congestion, guest kernels, SNR and 6 GHz security | [QoS scheduling](https://www.cisco.com/c/en/us/td/docs/routers/ios-xe/quality-of-service/quality-of-service/m_qos-scheduling.html), [6 GHz WLANs](https://www.cisco.com/c/en/us/support/docs/wireless/catalyst-9800-series-wireless-controllers/223061-migrate-to-wi-fi-7-and-6ghz.html) |
| 38-08, 39-04 | Limit an Ansible run, read per-command results and challenge an unnecessary AI-suggested OSPF reset | [Ansible host patterns](https://docs.ansible.com/projects/ansible-core/devel/inventory_guide/intro_patterns.html), [ios_command](https://docs.ansible.com/projects/ansible/latest/collections/cisco/ios/ios_command_module.html) |

## Earlier review of the original 85 authored cards · 2026-12-27

The figures and open questions below describe the earlier pass.

| | |
|---|---|
| Notes read in full | 38 pages (`../Cisco-CCNA-200-301/revision-notes/`) |
| Cards read in full | the 85 written here (`../Cisco-CCNA-200-301/v2-cards.json`) |
| Not reviewed | the Anki deck's own 814 cards |
| Pages corrected | 10 |
| Added cards corrected | none beyond the two Codex had just found |

**How.** Every subnet, binary, wildcard, EUI-64, OSPF cost and STP cost answer was worked out again; all were
right. Everything that looked doubtful, and the numbers, defaults and commands most likely to be examined,
were looked up on cisco.com in about 55 searches. Those were read as search excerpts, not whole documents.
Only the configuration register pages and the `power inline` reference were opened and read.

## 1. Corrected

| Page | Was | Now | Source |
|---|---|---|---|
| 4 | Ctrl-U deletes the whole line | Deletes from the cursor back to the start of the line | [2960-X CLI](https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst2960x/software/15-2_2_e/consolidated_guide/command_reference/b_consolidated_2960x_1522e_cr/b_consolidated_2960x_1522e_cr_chapter_01100.html) |
| 4 | Cisco used IOS from its start in 1984 | Removed: no source | |
| 12 | Only `ip domain-lookup`, `ip domain-name` | Also the newer spelling without the hyphen | [IOS XE DNS guide](https://www.cisco.com/c/en/us/td/docs/routers/ios/config/17-x/ip-addressing/b-ip-addressing/m_configuring_dns.html) |
| 14 | Set speed and duplex by hand towards servers and network devices (slide) | Leave both ends on auto if both support it | [Catalyst 1000 interfaces](https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst1000/software/releases/15_2_7_e/configuration_guides/int_hw/b_1527e_int_and_hw_c1000_cg/configuring_interface_characteristics.html) |
| 15 | 0x2120 enters ROMMON | It also sets the console to 19200 baud | [Configuration register](https://www.cisco.com/c/en/us/support/docs/routers/10000-series-routers/50421-config-register-use.html) |
| 15 | `copy startup-config usb` (slide) | `copy startup-config usb0:` | [ISR 4000 flash guide](https://www.cisco.com/c/en/us/td/docs/routers/access/4400/flashmemory/isr4000_flashmem.html) |
| 20 | Serial `clock rate` defaults to 1.544 Mbps (slide) | The 1544 kbps default belongs to `bandwidth` | Learning Network threads only |
| 21 | VLAN 1002 shown as `active` | `act/unsup` | [2960-X VLAN commands](https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst2960x/software/15-2_2_e/consolidated_guide/command_reference/b_consolidated_2960x_1522e_cr/b_consolidated_152ex_2960-X_cr_chapter_010.html) |
| 21 | IP Phone 8845 shown as PoE class 3, 15.4 W | Class 2, 7.0 W, in the Catalyst 9300 layout | [8845 data sheet](https://www.cisco.com/c/en/us/products/collateral/collaboration-endpoints/unified-ip-phone-8800-series/datasheet-c78-734730.html), [`show power inline`](https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/16-9/command_reference/b_169_9300_cr/interface_and_hardware_commands.html) |
| 25 | PVST+ is the default on most Cisco switches (slide and card `1649099366629-0`) | Rapid PVST+ on Catalyst 9000, and on the 2960-X from 15.2(4)E | [Catalyst 9300 STP](https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-17/configuration_guide/lyr2/b_1717_lyr2_9300_cg/configuring_spanning_tree_protocol.html) |
| 25 | Short path cost is the default (slide) | Long is the default on newer Catalyst 9500 and 9600 releases | [Catalyst 9600 STP](https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9600/software/release/17-4/configuration_guide/lyr2/b_174_lyr2_9600_cg/configuring_spanning_tree_protocol.html) |
| 31, 32 | AnyConnect | Cisco Secure Client, formerly AnyConnect | [Release notes 5.0](https://www.cisco.com/c/en/us/td/docs/security/vpn_client/anyconnect/Cisco-Secure-Client-5/release/notes/release-notes-cisco-secure-client-5-0.html) |
| 32 | "Topic 5.2", the v1.1 number for security programs | Number removed: in v2.0, 5.2 is about AI prompts | v2.0 exam topics |
| 33 | `enable secret` is stored as type 5 | Type 9 by default from IOS XE 16.10.1 | [Catalyst 9600 passwords](https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9600/software/release/16-12/configuration_guide/sec/b_1612_sec_9600_cg/controlling_switch_access_with_passwords_and_privilege_levels.html) |
| 33 | `show aaa servers` checks TACACS+ servers | It covers RADIUS only; `show tacacs` covers TACACS+ | [`show aaa servers`](https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/security/s1/sec-s1-xe-3se-3850-cr-book/sec-s1-xe-3se-3850-cr-book_chapter_01.html) |

## 2. Confirmed

| Page | Facts | Source |
|---|---|---|
| 10, 21 | PoE 15.4, 30, 60 and 90 W; `auto`, `static`, `never`, `max` | [Catalyst 9300 PoE](https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-11/configuration_guide/int_hw/b_1711_int_and_hw_9300_cg/configuring_poe.html) |
| 10 | 1000BASE-SX and LX/LH reach | [SFP data sheet](https://www.cisco.com/c/en/us/products/collateral/interfaces-modules/gigabit-ethernet-gbic-sfp-modules/datasheet-c78-366584.html) |
| 11 | MAC table: learns the source, floods the unknown, 300 s | [Catalyst 9300 administration](https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-17/configuration_guide/sys_mgmt/b_1717_sys_mgmt_9300_cg/administering_the_device.html) |
| 14 | Runts, giants, CRC, late collisions, input errors | [Troubleshoot switch ports](https://www.cisco.com/c/en/us/support/docs/switches/catalyst-6500-series-switches/12027-53.html) |
| 14 | CDP 60 / 180 s and on; LLDP 30 / 120 s and off | [CDP](https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst3560/software/release/15-0_2_se/configuration/guide/scg3560/swcdp.html), [LLDP](https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst3750x_3560x/software/release/15-2_1_e/configuration/guide/scg3750x/swlldp.pdf) |
| 16, 17 | Every default administrative distance | [Administrative distance](https://www.cisco.com/c/en/us/support/docs/ip/border-gateway-protocol-bgp/15986-admin-distance.html) |
| 18 | Ping symbols and defaults; IOS traceroute uses UDP | [Ping and traceroute](https://www.cisco.com/c/en/us/support/docs/ios-nx-os-software/ios-software-releases-121-mainline/12778-ping-traceroute.html), [Traceroute](https://www.cisco.com/c/en/us/support/docs/ip/ip-routed-protocols/22826-traceroute.html) |
| 20 | Neighbor states; MTU mismatch can stall EXSTART; cost; 10 / 40 s | [Neighbor states](https://www.cisco.com/c/en/us/support/docs/ip/open-shortest-path-first-ospf/13685-13.html), [EXSTART](https://www.cisco.com/c/en/us/support/docs/ip/open-shortest-path-first-ospf/13684-12.html), [OSPF guide](https://www.cisco.com/c/en/us/td/docs/switches/lan/c9000/lyr3-fwd/ospf/ospf-configuration-guide/ospf.html) |
| 21 | DTP results, default dynamic auto, same VTP domain | [VLAN trunks](https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-3/configuration_guide/vlan/b_173_vlan_9300_cg/configuring_vlan_trunks.html) |
| 21 | VTP modes; the highest revision wins | [VTP](https://www.cisco.com/c/en/us/td/docs/switches/lan/c9000/lyr2-fwd/vlan/vlan-configuration-guide/configure-vtp.html) |
| 22 | When an SVI is up | [Interface characteristics](https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst2960cx_3650cx/software/release/15-2_7_e/configuration_guide/b_1527e_consolidated_3560cx_2960cx_cg/configuring_interface_characteristics.html) |
| 23 | One-day lease, conflicts, own address never leased; T1 and T2 | [IOS DHCP server](https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/ipaddr_dhcp/configuration/15-mt/dhcp-15-mt-book/config-dhcp-server.html), [Troubleshoot DHCP](https://www.cisco.com/c/en/us/support/docs/ip/dynamic-address-allocation-resolution/27470-100.html) |
| 24 | HSRP and VRRP priority, timers, multicast and MAC addresses | [HSRP](https://www.cisco.com/c/en/us/td/docs/routers/ios/config/17-x/ntw-servs/b-network-services/m_fhp-hsrp-0.html), [HSRPv1 addresses](https://www.cisco.com/c/en/us/td/docs/dcn/nx-os/nexus9000/104x/unicast-routing-configuration/cisco-nexus-9000-series-nx-os-unicast-routing-configuration-guide/m_configuring_hsrp.html), [VRRP](https://www.cisco.com/c/en/us/td/docs/routers/ios/config/17-x/ntw-servs/b-network-services/m_fhp-vrrp-0.html) |
| 25 | Costs, timers, priority 32768 | [Catalyst 9500 STP](https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9500/software/release/17-3/configuration_guide/lyr2/b_173_lyr2_9500_cg/configuring_spanning_tree_protocol.html) |
| 25 | PortFast, BPDU guard and filter; root guard and loop guard recover by themselves | [Optional features](https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst2960x/software/15_2_6_e/configuration_guide/b_1526e_consolidated_2960x_cg/m_lay2_stpopt_cg_old.html), [Root guard](https://www.cisco.com/c/en/us/support/docs/lan-switching/spanning-tree-protocol/10588-74.html), [Loop guard](https://www.cisco.com/c/en/us/support/docs/lan-switching/spanning-tree-protocol-stp-8021d/218321-configure-stp-with-loop-guard-and-bpdu-s.html) |
| 26 | LACP and PAgP modes; what members must share | [EtherChannel](https://www.cisco.com/c/en/us/td/docs/switches/lan/c9000/lyr2-fwd/etherchannel/etherchannel-configuration-guide/m_ethernetchannel.html) |
| 27 | Port security defaults and violation modes; DAI and ARP ACLs | [Port security](https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst2960l/software/15-2_7_e/configuration_guide/sec/b_1527e_security_2960l_cg/port_security.html), [DAI](https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-9/configuration_guide/sec/b_179_sec_9300_cg/configuring_dynamic_arp_inspection.html) |
| 28 | ACL number ranges, default wildcard, implicit deny | [IP access lists](https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/sec_data_acl/configuration/xe-3s/sec-data-acl-xe-3s-book/sec-access-list-ov.html) |
| 29 | The four NAT address names; static, dynamic, overload | [NAT](https://www.cisco.com/c/en/us/td/docs/switches/lan/c9000/lyr3-fwd/nat/nat-configuration-guide/nat.html) |
| 30 | Address ranges, solicited-node groups, link-local next hop | [IPv6 basics](https://www.cisco.com/c/en/us/td/docs/voice_ip_comm/uc_system/IPv6/vtgs_b_ipv6-deployment-guide-for-cisco/vtgs_b_ipv6-deployment-guide-for-cisco_chapter_01.html), [MDS IPv6](https://www.cisco.com/c/en/us/td/docs/dcn/mds9000/sw/9x/configuration/ip-services/cisco-mds-9000-nx-os-ip-services-configuration-guide-9x/configuring-ipv6.html), [Static routing](https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/iproute_pi/configuration/xe-16-10/iri-xe-16-10-book/ip6-route-static-xe.pdf) |
| 31 | Classic unicast policy-based IPsec limitations; GETVPN keeps the addresses in tunnel mode | [Multicast security](https://sec.cloudapps.cisco.com/security/center/resources/multicast_toolkit.html) |
| 33 | SSH keys, privilege levels, 10-minute timeout, stratum 8 | [SSH](https://www.cisco.com/c/en/us/support/docs/security-vpn/secure-shell-ssh/4145-ssh.html), [Privilege levels](https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/sec_usr_cfg/configuration/15-sy/sec-usr-cfg-15-sy-book/sec-cfg-sec-4cli.html), [`exec-timeout`](https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/fundamentals/command/cf_command_ref/D_through_E.html), [`ntp master`](https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/bsm/command/bsm-cr-book/bsm-cr-n1.html) |
| 34 | Logging defaults; SNMPv3 views; traps default to version 1 | [Logging](https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9500/software/release/17-4/configuration_guide/sys_mgmt/b_174_sys_mgmt_9500_cg/configuring_system_message_logs.html), [SNMP](https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/snmp/command/nm-snmp-cr-book/nm-snmp-cr-s5.html) |
| 37 | CAPWAP ports and discovery; −67 dBm and 25 dB for voice; WPA3 or Enhanced Open on 6 GHz | [AP join](https://www.cisco.com/c/en/us/support/docs/wireless/catalyst-9120axe-access-point/221056-understand-the-ap-join-process-with-the.html), [Voice site survey](https://www.cisco.com/c/en/us/td/docs/wireless/technology/vowlan/troubleshooting/vowlan_troubleshoot/8_Site_Survey_RF_Design_Valid.html), [WPA3](https://www.cisco.com/c/en/us/td/docs/wireless/controller/9800/technical-reference/wpa3-dg.pdf) |
| 38 | SD-WAN's new names | [Release notes 20.12](https://www.cisco.com/c/en/us/td/docs/routers/sdwan/release/notes/controllers-20-12/rel-notes-controllers-20-12.html) |

SCP, SFTP, storm control, RA guard, packet capture, OSPFv3, transceiver levels, agentic AI and Ansible were
looked up when those sections were written.

## 3. What this check missed

A fourth Codex review the same day found eleven more problems in the notes, all since corrected. Few were
wrong numbers or commands. Most were overstated explanations (all traffic crosses the STP root, a PC can have
only one gateway), examples that disagreed with each other, and "must study" lists naming topics v2.0 leaves
out. So this check covers facts, not every sentence. It also missed that Catalyst 9000 switches
[do not support a falling storm-control threshold](https://www.cisco.com/c/en/us/td/docs/switches/lan/c9000/lyr2-fwd/flowcontrol-stormcontrol/flow-control-and-storm-control-configuration-guide/m-storm-control.pdf).

A fifth Codex review found ten more in the notes. All 38 pages were then read once from start to end for the
three kinds of mistake that kept coming back, and about 30 further spots were corrected:

- **Examples that do not work as typed.** Missing `no shutdown` and a routing loop in section 22 (Cisco's IPv6
  guide also shows a [static route to `Null0` as a discard route](https://www.cisco.com/c/en/us/td/docs/routers/ios/config/17-x/ip-routing/b-ip-routing/m_ip6-route-static-xe.html)), two of four routers left unconfigured
  in section 16, and an AP trunk in section 37 that left out the AP's own management VLAN.
- **A symptom given only one cause.** DHCP, DNS, ping and "route is there but no reply" tables in sections 12,
  13, 16, 18, 21 and 30.
- **Rules stated too strongly.** An SVI needs a port that is up
  [and forwarding in spanning tree](https://www.cisco.com/c/en/us/support/docs/switches/catalyst-6500-series-switches/41141-188.html).
  DAI drops the attacker's ARP because
  [no binding matches it](https://www.cisco.com/c/en/us/td/docs/switches/lan/c9000/sec-crypto/fhs-sisf/fhs-and-sisf-configuration-guide/dynamic-arp-inspection.html),
  not because the table knows the gateway. `terminal monitor` does not override a
  [`logging monitor` level](https://www.cisco.com/c/en/us/td/docs/ios-xml/ios/bsm/configuration/15-mt/bsm-15-mt-book/bsm-troubleshooting.html).

The configurations were read, not run: none has been typed into Packet Tracer or a real device.

## 4. Not confirmed on a Cisco page

- OSPF's 224.0.0.5 and 224.0.0.6 (they are in RFC 2328).
- 10GBASE-SR reaching 300 m on OM3 and 400 m on OM4.
- 0x2100 entering ROMMON at 9600 baud. No page names the value; it follows from Cisco's bit tables.
- Pages and sections v2.0 leaves out (RIP and EIGRP, QoS, REST, SD-Access) had only a light check.
- Example outputs show the right layout and values, but none was captured from a real device.
