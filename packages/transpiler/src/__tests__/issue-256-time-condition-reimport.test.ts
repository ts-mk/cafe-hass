import type { FlowGraph } from '@cafe/shared';
import { describe, expect, it } from 'vitest';
import { FlowTranspiler } from '../FlowTranspiler';
import { YamlParser } from '../parser/YamlParser';

/**
 * A time condition is written into the state machine as
 * `{% if now().strftime('%H:%M:%S') >= '21:00' %}target{% else %}END{% endif %}`.
 * The `%` inside the strftime format stopped the parser from finding the end of
 * the `{% if %}` tag, so the condition came back without its outgoing edges
 * (upstream issue 256).
 */
describe('Issue 256 - time condition re-import', () => {
  const issueYaml = `
alias: Test
description: ''
triggers:
  - alias: 13m is charging
    trigger: state
    entity_id:
      - sensor.13m_battery_state
    to: Charging
  - trigger: time
    at: '08:00:00'
conditions: []
actions:
  - variables:
      current_node: >-
        {% if trigger.idx == "0" %}condition_1789939523961_4{% else
        %}action_1789938921872_2{% endif %}
      flow_context: {}
  - alias: State Machine Loop
    repeat:
      until:
        - condition: template
          value_template: '{{ current_node == "END" }}'
      sequence:
        - choose:
            - conditions:
                - condition: template
                  value_template: '{{ current_node == "action_1789938921872_2" }}'
              sequence:
                - action: script.turn_on_the_tv
                - variables:
                    current_node: END
            - conditions:
                - condition: template
                  value_template: '{{ current_node == "condition_1789939523961_4" }}'
              sequence:
                - variables:
                    current_node: >-
                      {% if now().strftime('%H:%M:%S') >= '21:00'
                      %}action_1789938921872_2{% else %}END{% endif %}
          default:
            - data:
                message: 'C.A.F.E.: Unknown state "{{ current_node }}", ending flow'
                level: warning
              action: system_log.write
            - variables:
                current_node: END
mode: single
`;

  const conditionTemplate =
    "{% if now().strftime('%H:%M:%S') >= '21:00' %}action_1789938921872_2{% else %}END{% endif %}";

  it('keeps the condition node true edge', async () => {
    const result = await new YamlParser().parse(issueYaml);
    expect(result.success).toBe(true);
    const graph = result.graph;
    if (!graph) throw new Error('expected a parsed flow');

    const handles = graph.edges
      .filter((e) => e.source === 'condition_1789939523961_4')
      .map((e) => `${e.sourceHandle}:${e.target}`);
    expect(handles).toEqual(['true:action_1789938921872_2']);
  });

  it('exports the condition template unchanged after re-import', async () => {
    const result = await new YamlParser().parse(issueYaml);
    const graph = result.graph;
    if (!graph) throw new Error('expected a parsed flow');

    const { yaml } = new FlowTranspiler().transpile(graph, { forceStrategy: 'state-machine' });
    expect(yaml).toContain(conditionTemplate);
  });

  it('round-trips string literals holding Jinja delimiters', async () => {
    const flow: FlowGraph = {
      id: '99999999-8888-4777-8666-256256256256',
      version: 1,
      name: 'Jinja delimiters in literals',
      nodes: [
        {
          id: 'trigger_0',
          type: 'trigger',
          position: { x: 0, y: 0 },
          data: { trigger: 'state', entity_id: ['binary_sensor.a'] },
        },
        {
          id: 'trigger_1',
          type: 'trigger',
          position: { x: 0, y: 200 },
          data: { trigger: 'state', entity_id: ['binary_sensor.b'] },
        },
        {
          id: 'cond',
          type: 'condition',
          position: { x: 300, y: 100 },
          data: {
            condition: 'template',
            value_template: "{{ states('sensor.label') in ['%}', '{x}', \"50%\"] }}",
          },
        },
        {
          id: 'act_true',
          type: 'action',
          position: { x: 600, y: 0 },
          data: { service: 'light.turn_on', target: { entity_id: 'light.yes' } },
        },
        {
          id: 'act_false',
          type: 'action',
          position: { x: 600, y: 200 },
          data: { service: 'light.turn_off', target: { entity_id: 'light.no' } },
        },
      ],
      edges: [
        { id: 'e0', source: 'trigger_0', target: 'cond' },
        { id: 'e1', source: 'trigger_1', target: 'cond' },
        { id: 'e2', source: 'cond', target: 'act_true', sourceHandle: 'true' },
        { id: 'e3', source: 'cond', target: 'act_false', sourceHandle: 'false' },
      ],
    };

    const transpiler = new FlowTranspiler();
    const { yaml } = transpiler.transpile(flow, { forceStrategy: 'state-machine' });
    if (!yaml) throw new Error('expected generated yaml');

    const result = await new YamlParser().parse(yaml);
    const graph = result.graph;
    if (!graph) throw new Error('expected a parsed flow');

    const handles = graph.edges
      .filter((e) => e.source === 'cond')
      .map((e) => `${e.sourceHandle}:${e.target}`)
      .sort();
    expect(handles).toEqual(['false:act_false', 'true:act_true']);

    const condition = graph.nodes.find((n) => n.id === 'cond');
    expect(condition?.data).toMatchObject({ value_template: flow.nodes[2].data.value_template });

    const reexported = transpiler.transpile(graph, { forceStrategy: 'state-machine' });
    expect(reexported.yaml).toBe(yaml);
  });
});
