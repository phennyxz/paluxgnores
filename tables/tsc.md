# TSC — tabela sufixal consonantal

**Estado:** tabela de trabalho aceita pelo autor para documentação e desenvolvimento em 26/12/2026; combinações e cobertura ainda a homologar. Não é uma afirmação de gramática completa.

A TSC é comum a `sc1` e `sc2`. As duas posições têm a mesma natureza funcional; não há uma tabela exclusiva de sintaxe para sc1 e outra de lógica para sc2. A posição pode influenciar escopo, prioridade e interpretação de combinações, ainda a formalizar.

## Inventário

| Par | Eixo | Primeiro polo | Segundo polo |
|---|---|---|---|
| B/P | Hierarquia | B — principal/autônomo | P — subordinado/dependente |
| K/G | Polaridade | K — negação | G — confirmação |
| D/T | Informação | D — indicação/afirmação | T — interrogação |
| F/V | Direção | F — origem | V — destino |
| H/X | Contextualização | H — neutro | X — contextual |
| L/R | Associação | L — qualificação intrínseca | R — relação extrínseca |
| M/N | Participação | M — meio/instrumento | N — objeto/alvo |
| S/Z | Condicionalidade | S — condição | Z — consequência |

Os pares constituem eixos binários complementares ou antagonistas, não dezesseis funções arbitrariamente isoladas. D/T exemplifica informar versus solicitar informação; K/G trata da polaridade (negar versus confirmar). A indicação por D não é, por si só, confirmação por G.

## Composição

O sufixo preserva CVC: `sc1 + sv + sc2`. Quando somente sc2 precisa exercer função expressiva, sc1 = H, conforme N08. H não elimina o campo nem a vogal temporal.

A finalidade dos operadores é estruturar relações entre termos, hierarquia e intenção lógica; não substituir a raiz/mod nem a relação da referência com o conceito (pc).

Considerando a tabela temporal de trabalho, estes são exemplos de sufixos isolados, não palavras completas ou regras definitivas de precedência:

| Sufixo | Leitura pretendida para teste |
|---|---|
| had | indicação presente |
| hat | interrogação presente |
| hak | negação presente |
| hag | confirmação presente |
| kad | indicação negativa |
| kat | interrogação negativa |
| gat | solicitação de confirmação |
| pag | confirmação de termo subordinado |

## Validação pendente

- H/X, L/R e M/N: verificar delimitação e sobreposições.
- Definir composição, precedência, escopo local/global, alcance de negação/interrogação e compatibilidade de combinações.
- Testar a representação de comparação, quantificação, coordenação, alternativas, referência anterior, possibilidade, obrigação, finalidade e subordinação recursiva.
- Verificar casos que exigem três funções (por exemplo, termo subordinado, objeto e negado), sem criar campos novos antes de avaliar as regras de composição.
- Correlacionar posteriormente com pc sem identidade semântica obrigatória ou usurpação de funções.

Proveniência: Sistema fonético binário.pdf, pp. 35–43, 81–90 e 139–143; diálogo de consolidação posterior, no qual o autor reafirmou a complementaridade D/T e aceitou a matriz como base de trabalho. As atribuições históricas conflitantes estão em [REFERENCES.md](../REFERENCES.md). Consulte [TSV](tsv.md) e [SPEC.md](../SPEC.md).
