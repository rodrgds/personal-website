import {
  opcoes,
  escolha,
  pausa,
  s,
  q,
  row,
  eq,
  table,
  fig,
  txt,
  line,
  box,
  dot,
  arrow,
  at,
  path,
} from "./kit";

function node(x: number, y: number, name: string, color = "blue") {
  return dot(x, y, 48, color) + txt(x, y, name, "paper", 44);
}

// Same coordinates throughout the calculation so a change of predecessor is visible.
const points = {
  A: [80, 275],
  B: [440, 75],
  C: [440, 475],
  D: [830, 75],
  E: [830, 475],
} as const;
type Vertex = keyof typeof points;
const edges: [Vertex, Vertex, number, number, number][] = [
  ["A", "B", 6, 220, 135],
  ["A", "C", 2, 220, 415],
  ["B", "C", 1, 389, 275],
  ["B", "D", 2, 635, 30],
  ["C", "D", 6, 690, 290],
  ["C", "E", 7, 635, 520],
  ["D", "E", 1, 885, 275],
];
function map(
  { fixed, add = "" }: { fixed: string; add?: string },
  branches: [Vertex, Vertex][],
  ...details: string[]
) {
  return fig(
    555,
    "Grafo de cinco routers e custos das ligações. A origem é A.",
    ...edges.map(([a, b]) => {
      const [x, y] = points[a],
        [u, v] = points[b];
      return line(x, y, u, v, "muted", 4);
    }),
    ...branches.map(([a, b]) => {
      const [x, y] = points[a],
        [u, v] = points[b];
      return line(x, y, u, v, "green", 12);
    }),
    ...edges.map(([, , weight, x, y]) => txt(x, y, String(weight))),
    ...Object.entries(points).map(([v, [x, y]]) => {
      const base = node(x, y, v, fixed.includes(v) ? "green" : "blue");
      const before = add.indexOf(v);
      if (before < 0) return base;
      return at("0-" + before, base) + at(before + 1, node(x, y, v, "green"));
    }),
    ...details,
  );
}
const side = (y: number, label: string, color = "ink") =>
  txt(1310, y, label, color, 47);

export default [
  s(
    "Quem escolheu a saída?",
    [
      fig(
        380,
        "Um router instala uma rota e consulta-a quando chega um pacote.",
        box(520, 25, 640, 115),
        txt(840, 82, "Calcular a rota", "blue"),
        arrow(840, 142, 840, 219, "blue", 7),
        box(520, 225, 640, 125, "green"),
        txt(840, 287, "Tabela de R1"),
        at(
          1,
          txt(212, 222, "pacote IP"),
          arrow(55, 287, 493, 287, "green", 8),
          arrow(1187, 287, 1610, 287, "green", 8),
          txt(1400, 222, "para R2"),
        ),
      ),
      row("<b>Plano de controlo</b> · calcula e instala rotas."),
      row("<b>Plano de dados</b> · consulta a tabela por pacote.", 1),
    ],
    [
      "Quando a fotografia vai a caminho da Inês, já sabes consultar uma tabela e escolher o prefixo mais longo. Mas quem escreveu lá que a saída era pelo router R2? Podias ter sido tu, à mão. Se houver centenas de routers e uma ligação falhar a meio da noite, dá jeito que eles troquem informação e refaçam as contas. Chamamos a esse trabalho routing, no plano de controlo.",
      "Agora chega um pacote. R1 procura o destino na tabela que já tem e envia o pacote pela saída indicada. É o forwarding, no plano de dados. Imagina quanto tempo perderíamos se cada fotografia obrigasse todos os routers a negociar o percurso outra vez.",
    ],
  ),
  s(
    "Desenhar a rede como um grafo",
    [
      map(
        { fixed: "" },
        [],
        side(60, "G = (V, E)"),
        side(165, "V = {A, B, C, D, E}"),
        at(1, side(280, "E contém ligações"), side(365, "c(A, C) = 2", "blue")),
        at(2, side(480, "A → C → B", "green")),
      ),
      row("Neste grafo, cada ligação serve nos dois sentidos."),
    ],
    [
      "Apaga os endereços e os pormenores das interfaces por um instante. Ficam cinco pontos e os traços entre eles. A isto chama-se um grafo, G. Os pontos são os vértices, ou nós. Aqui cada um representa um router. V é o conjunto desses cinco vértices. O E da fórmula vem de edges, as arestas. No desenho, E é também o nome do último router.",
      "Uma aresta representa uma ligação direta. A e C são vizinhos. Escrevo c de A vírgula C para o custo dessa ligação, que vale dois. Sem setas, vamos assumir o mesmo custo na volta. A e D não são vizinhos.",
      "Um caminho é uma sequência de nós ligados. De A até B posso passar por C. São duas ligações, ou dois saltos, mesmo que tenha escrito três letras.",
    ],
  ),
  q(
    "Curto em que sentido?",
    [
      map(
        { fixed: "" },
        [],
        side(55, "De A até B"),
        side(160, "Menos saltos?"),
        side(243, "Menor soma?"),
        at(1, side(355, "A → B     1 salto", "blue")),
        at(2, side(460, "A → C → B     2 + 1 = 3", "green")),
      ),
      row("Compara a ligação direta com a passagem por C."),
    ],
    [
      "Quero que dês duas respostas para a mesma viagem. Primeiro, cada ligação que atravessas conta uma unidade. Depois, cada ligação cobra o número que está escrito junto dela. Escolhe entre ir diretamente de A a B e fazer um desvio por C. Será que o melhor caminho muda?",
      "Para contar saltos, o traço direto ganha. Só atravessas uma ligação. Via C, atravessas duas. Se todos os custos fossem um, minimizar a soma e minimizar o número de saltos davam sempre o mesmo resultado.",
      "Agora usa os valores do desenho. Diretamente pagas seis. Via C pagas dois e depois um, três no total. A regra que dá um valor a cada percurso chama-se métrica. Precisamos de a conhecer antes de escolher o caminho.",
    ],
  ),
  s(
    "Da capacidade ao custo",
    [
      row("C é a capacidade em Mbit/s. Usamos o custo 1/C."),
      table(
        [
          ["Ligação", "C (Mbit/s)", "Custo"],
          ["A → X", "5", "1/5 = 0,20"],
          ["X → B", "2", "1/2 = 0,50"],
        ],
        [0, 1, 1],
      ),
      eq("0,20 + 0,50 = 0,70", 2),
      row("Multiplicar todos os custos por 10 dá 2 + 5 = 7.", 3),
    ],
    [
      "Lê com atenção a expressão inversamente proporcional à capacidade. Uma ligação mais rápida deve ficar mais barata. Vou chamar C à capacidade e usar um a dividir por C. Neste exemplo tomo sempre o valor de C em megabits por segundo. O resultado vai servir de peso no grafo.",
      "Cinco megabits por segundo dão um quinto, zero vírgula dois. Dois megabits por segundo dão meio. Repara como o segundo troço, mais lento, pesa mais.",
      "Para atravessar ambos somo os inversos. Se somasses as capacidades antes de inverter, estarias a imaginar uma ligação de sete megabits por segundo que aqui não existe.",
      "Podes escolher uma constante comum conveniente. Se multiplicares tudo por dez, cada caminho fica dez vezes mais caro e a ordem mantém-se. Se te pedirem o custo original, desfaz a escala.",
    ],
  ),
  q(
    "Que caminho leva mais dados?",
    [
      row("Ligações livres, em Mbit/s. Compara os dois trajetos."),
      fig(
        255,
        "No primeiro percurso há uma ligação de 6 Mbit/s. No segundo há duas de 10 Mbit/s.",
        line(150, 65, 880, 65),
        line(150, 194, 880, 194),
        node(150, 65, "A"),
        node(880, 65, "B"),
        node(150, 194, "A"),
        node(515, 194, "X"),
        node(880, 194, "B"),
        txt(515, 28, "6"),
        txt(333, 155, "10"),
        txt(698, 155, "10"),
        at(
          1,
          txt(1300, 65, "1/6 ≈ 0,167", "green"),
          txt(1300, 194, "1/10 + 1/10 = 0,20"),
        ),
      ),
      row("Qual minimiza a soma de 1/C? E qual tem maior débito?"),
      eq("Via X, o limite é min(10, 10) = 10 Mbit/s", 2),
    ],
    [
      "Imagina uma transferência longa. Despreza os cabeçalhos, as perdas e o restante tráfego. Podes usar uma ligação de seis ou atravessar duas de dez, uma a seguir à outra. Escolhe primeiro pela soma dos inversos. Depois pensa em quantos bits por segundo conseguem chegar ao destino em regime permanente.",
      "O custo direto é um sexto. Via X tens dois décimos. Um sexto é menor, portanto a métrica aditiva escolhe a ligação direta.",
      "Mas X pode enviar um pacote enquanto recebe o seguinte. Quando a sequência já está em andamento, manda a ligação mais lenta do percurso, o estrangulamento. O mínimo entre dez e dez é dez, acima dos seis da ligação direta. Maximizar esse mínimo pode dar outra escolha.",
    ],
  ),
  q(
    "O losango das cinco ligações",
    [
      fig(
        365,
        "Capacidades em Mbit/s entre A, R1, R2 e B. Também há uma ligação entre R1 e R2.",
        path("M180 183 L780 60 L1380 183 L780 305 Z", "muted"),
        line(780, 60, 780, 305, "muted"),
        at(2, path("M180 183 L780 60 L1380 183", "green", 12)),
        node(180, 183, "A"),
        node(780, 60, "R1"),
        node(780, 305, "R2"),
        node(1380, 183, "B"),
        txt(465, 70, "5"),
        txt(1095, 70, "2"),
        txt(465, 302, "1"),
        txt(1095, 302, "4"),
        txt(834, 182, "1"),
      ),
      row("Escolhe a rota de custo mínimo e o seu débito. Custo = 1/C."),
      row("Via R1 dá 0,20 + 0,50 = 0,70. Via R2 dá 1 + 0,25 = 1,25.", 1),
      eq("Via R1 · mín(5, 2) = 2 Mbit/s", 2),
    ],
    [
      "Agora tens liberdade para mudar de ramo a meio. Os números são capacidades em megabits por segundo. Faz a conta para os dois caminhos de dois saltos e para os dois que atravessam a ligação vertical. Procura o menor custo de A até B. Não precisas de voltar a um nó que já visitaste, porque cada volta acrescentaria custo.",
      "Por cima somo um quinto com meio e obtenho zero vírgula sete. Por baixo, um mais um quarto dá um vírgula vinte e cinco. Falta saber se compensa combinar a entrada mais rápida com a saída mais rápida.",
      "Descer de R1 para R2 custa um. Fica zero vírgula dois mais um mais zero vírgula vinte e cinco. No sentido inverso fica um mais um mais meio. Ganha o caminho superior, por R1. Agora muda a conta. Esse caminho tem uma ligação de cinco e outra de dois megabits por segundo. A mais lenta limita o débito sustentado a dois.",
    ],
  ),
  s(
    "E se pudermos repartir o tráfego?",
    [
      row("Capacidades em Mbit/s. A pode usar vários caminhos para B."),
      fig(
        348,
        "O tráfego em cada seta não pode ultrapassar a capacidade. O que entra em cada router também tem de sair.",
        ...[
          [229, 163, 728, 68],
          [831, 68, 1330, 163],
          [229, 189, 728, 281],
          [831, 281, 1330, 189],
          [780, 108, 780, 238],
        ].map(([x, y, u, v]) => arrow(x, y, u, v, "muted", 6)),
        node(180, 176, "A"),
        node(780, 55, "R1"),
        node(780, 293, "R2"),
        node(1380, 176, "B"),
        txt(464, 62, "5"),
        txt(1093, 62, "2"),
        txt(464, 291, "1"),
        txt(1093, 291, "4"),
        txt(840, 190, "1"),
        at(1, line(1120, 7, 440, 341, "orange", 7, true)),
      ),
      row("O corte separa {A, R1} de {R2, B}.", 1),
      eq("Só podem passar 1 + 1 + 2 = 4 Mbit/s.", 2),
    ],
    [
      "Vou mudar uma única condição do losango. Agora posso dividir o tráfego por vários caminhos e usar as setas ao mesmo tempo. O que entra num router tem de sair, sem criar dados e sem os acumular. A isto chamamos um fluxo. Estamos a calcular um limite ideal.",
      "Traça uma linha que ponha A de um lado e B do outro. Isto é um corte. Pus R1 do lado de A e R2 do lado de B. Para cada unidade que sai de A e chega a B, tenho de atravessar a linha pelo menos uma vez.",
      "Conta só as setas que atravessam do lado de A para o lado de B. Um de A para R2, outro de R1 para R2 e dois de R1 para B. Quatro é um limite superior. Ainda falta demonstrar que conseguimos mandar esses quatro.",
    ],
  ),
  q(
    "Consegues atingir o limite?",
    [
      row(
        "Cada ligação tem a capacidade indicada. Distribui 4 Mbit/s pelos três percursos de A até B.",
      ),
      table([
        ["Percurso", "Capacidades em Mbit/s", "Fluxo escolhido"],
        ["A → R1 → B", "5 e 2", '<span data-show="1">2</span>'],
        ["A → R2 → B", "1 e 4", '<span data-show="1">1</span>'],
        ["A → R1 → R2 → B", "5, 1 e 4", '<span data-show="2">1</span>'],
      ]),
      row("A → R1 leva 3 dos 5. R2 → B leva 2 dos 4.", 2),
      eq("Fluxo máximo = corte mínimo = 4 Mbit/s", 3),
    ],
    [
      "Para mostrar que o limite é atingível, escreve um débito em cada linha. Depois soma tudo o que usa a mesma ligação, porque não podemos gastar a mesma capacidade duas vezes. Tenta chegar a quatro sem violar nenhum limite.",
      "No caminho de cima cabem dois e no de baixo cabe um. Já usei toda a saída de R1 para B e toda a entrada de A para R2. Parece que ficámos presos nos três.",
      "Mas posso ir de A para R1, descer para R2 e só aí seguir para B. Cabe mais um. Confirma as duas ligações partilhadas. Três é menor do que cinco e dois é menor do que quatro.",
      "Conseguimos quatro e provámos que mais do que quatro era impossível. O teorema do fluxo máximo e corte mínimo diz que no modelo de fluxo estes dois valores coincidem. Se o exame exigir uma única rota de custo mínimo, volta aos dois megabits por segundo.",
    ],
  ),
  escolha(
    "Que caminho usa o TCP?",
    "A rota minimiza a soma de 1/C. Via X há 6 e 6 Mbit/s. Via Y há 20 e 4 Mbit/s. O RTT é 40 ms nas duas rotas. Com janela útil de 10 000 B e sem perdas, qual é a rota e o débito máximo do TCP?",
    [
      "Via Y · 2 Mbit/s",
      "Via X · 6 Mbit/s",
      "Via X · 2 Mbit/s",
      "Via Y · 4 Mbit/s",
    ],
    "A",
    "Custos · X dá 1/6 + 1/6 ≈ 0,333. Y dá 1/20 + 1/4 = 0,30.",
    [
      "A decisão de encaminhamento obedece à métrica indicada. Para o TCP usamos a aproximação da janela sobre o tempo de ida e volta, sem contar cabeçalhos. Assinala o par que descreve o que acontece. Escreve as contas numa ordem que consigas defender.",
      "Por X, o custo é um terço. Por Y, dá três décimas. O router escolhe Y, embora o troço mais lento dessa rota só permita quatro megabits por segundo. Temos a primeira metade da resposta.",
      "A janela deixa passar oitenta mil bits em quarenta milissegundos. São dois megabits por segundo, abaixo dos quatro que a rota suporta. A opção D seria possível se a janela fosse suficientemente grande. A C acerta no débito mas troca o critério usado para escolher o percurso.",
    ],
  ),
  s(
    "Dijkstra começa na origem",
    [
      map(
        { fixed: "A" },
        [],
        side(50, "S = {A}", "green"),
        side(145, "Destino     D, p"),
        at(1, side(228, "B         6, A"), side(310, "C         2, A")),
        at(2, side(395, "D         ∞, ?"), side(475, "E         ∞, ?")),
      ),
      row("D é o custo conhecido e p o antecessor. Custos ≥ 0."),
    ],
    [
      "Experimentar todos os percursos depressa se torna impraticável. Dijkstra resolve o problema a partir de uma origem, aqui A, com custos não negativos. Os números voltam a ser custos. A verde temos S, o conjunto dos nós cujo custo mínimo já é definitivo. A começa lá porque estar em A custa zero.",
      "Para cada destino v, D de v guarda o melhor custo descoberto até agora. O p de v diz de onde entrei em v, o antecessor. Só explorei as ligações de A. B custa seis e C custa dois. Entro em ambos vindo de A.",
      "Ainda não descobri caminho até ao router chamado D nem até E. Escrevo infinito para esse custo provisório. O ponto de interrogação diz que ainda não há antecessor.",
    ],
  ),
  s(
    "Primeira escolha, C",
    [
      map(
        { fixed: "AC" },
        [["A", "C"]],
        side(50, "S = {A, C}", "green"),
        side(142, "D(C) = 2"),
        at(
          1,
          side(232, "B     2 + 1 = 3 < 6", "orange"),
          side(315, "p(B) passa a C"),
        ),
        at(2, side(405, "D     2 + 6 = 8"), side(488, "E     2 + 7 = 9")),
      ),
      eq("Se D(C) + c(C, v) &lt; D(v), atualiza D(v).", 1),
    ],
    [
      "Dois é o menor custo fora de S. Posso fixar C porque qualquer desvio teria de sair da zona já explorada pagando pelo menos dois, e daí em diante os custos nunca são negativos. Vou testar cada saída de C para um nó ainda por fixar.",
      "Para cada vizinho v, somo o custo até C ao da ligação de C a v. Para B já tinha seis. Se chegar a C por dois e depois pagar um, fico com três. É melhor, portanto substituo o seis por três e troco o antecessor de B. Agora chego a B vindo de C.",
      "Para D pago dois mais seis. Para E pago dois mais sete. Ambos melhoram infinito e ficam com C por antecessor. Neste momento os três candidatos custam três, oito e nove.",
    ],
  ),
  q(
    "Quem entra a seguir em S?",
    [
      map(
        { fixed: "AC", add: "B" },
        [["A", "C"]],
        at("0-0", side(55, "S = {A, C}", "green")),
        at("0-1", side(147, "B → 3     D → 8     E → 9")),
        at(2, side(147, "B → 3     D → 5     E → 9")),
        at(
          1,
          side(55, "S = {A, C, B}", "green"),
          line(440, 125, 440, 425, "green", 12),
          side(254, "Entra B por 3", "green"),
        ),
        at(
          2,
          side(350, "D     3 + 2 = 5 < 8", "orange"),
          side(442, "p(D) = B     E fica a 9"),
        ),
      ),
      row("Escolhe o nó e atualiza os custos ainda provisórios."),
    ],
    [
      "Tens o estado exato da conta anterior. Escolhe quem entra agora no conjunto S e escreve os custos que ficam para os outros dois. Decide também se algum antecessor muda. Usa o custo acumulado até cada nó, mesmo quando há um cabo direto da origem.",
      "O menor dos três custos acumulados é três, portanto entra B. O seis que vês no traço direto de A para B continua a ser o custo daquela ligação. A nossa melhor maneira de chegar a B já passa por C.",
      "De B para D pago mais dois. Três mais dois dá cinco, abaixo dos oito anteriores. D passa a ter B como antecessor. B não tem ligação a E, por isso o nove de E fica como estava.",
    ],
  ),
  s(
    "Fechar a árvore a partir de A",
    [
      map(
        { fixed: "ACB", add: "DE" },
        [
          ["A", "C"],
          ["C", "B"],
        ],
        at("0-0", side(52, "S = {A, C, B}", "green")),
        at("1-1", side(52, "S = {A, C, B, D}", "green")),
        at(2, side(52, "S = {A, C, B, D, E}", "green")),
        at("0-0", side(145, "D custa 5     E custa 9")),
        at(1, side(145, "D custa 5     E custa 6")),
        at(
          1,
          line(490, 75, 780, 75, "green", 12),
          side(251, "Entra D por 5"),
          side(337, "E     5 + 1 = 6 < 9", "orange"),
        ),
        at(
          2,
          line(830, 125, 830, 425, "green", 12),
          side(449, "Entra E por 6", "green"),
        ),
      ),
      row("A → C → B → D → E custa 2 + 1 + 2 + 1 = 6.", 2),
    ],
    [
      "Restam dois candidatos. Para chegar a D já conseguimos cinco e para E ainda temos nove. A verde estão as ligações que justificam os custos definitivos. Repara que, nesta fase, a ligação direta de C a D já perdeu a corrida.",
      "Escolho D por cinco e junto a ligação que vem do seu antecessor, B. Vale a pena testar o último troço. Mais uma unidade leva-me a E por seis. Substituo nove por seis e o antecessor de E passa de C para D.",
      "Finalmente fixo E. Já consigo chegar de A a qualquer destino seguindo apenas as ligações verdes. Não há voltas fechadas e há um único caminho entre cada par de nós. É uma árvore. Neste caso particular ficou com a forma de uma cadeia.",
    ],
  ),
  s(
    "A conta numa folha de exame",
    [
      table(
        [
          ["S", "B", "C", "D", "E"],
          ["A", "6, A", "2, A", "∞", "∞"],
          ["A C", "3, C", "2, A", "8, C", "9, C"],
          ["A C B", "3, C", "2, A", "5, B", "9, C"],
          ["A C B D", "3, C", "2, A", "5, B", "6, D"],
          ["A C B D E", "3, C", "2, A", "5, B", "6, D"],
        ],
        [0, 0, 1, 2, 3, 4],
      ),
      row(
        "Cada célula guarda D(v), p(v). Segue os antecessores na última linha.",
        4,
      ),
    ],
    [
      "Na folha, reserva uma coluna para S e outra para cada destino. Escreve o custo e o antecessor, por esta ordem. Em cada linha, procura o menor custo fora de S.",
      "Entra C. Vê como a coluna de B mudou nas duas parcelas. Baixou o custo e mudou o antecessor. D e E passam a ter custo finito.",
      "Entra B por três. Só muda a coluna de D. O cinco veio de somar dois aos três de B.",
      "Entra D por cinco. E troca o nove pelo seis e passa a apontar para D.",
      "Entra E. Segue agora os antecessores. E aponta para D, D para B, B para C e C para A. Inverte a lista. A ordem de entrada em S coincide com o percurso por acaso. Numa árvore com ramos, copiar essa ordem poderia inventar ligações.",
    ],
  ),
  q(
    "Antecessor ou próximo salto?",
    [
      fig(
        235,
        "Caminho calculado e interfaces no primeiro salto.",
        line(112, 91, 1560, 91, "green", 8),
        ...["A", "C", "B", "D", "E"].map((n, i) =>
          node([112, 595, 915, 1235, 1560][i], 91, n),
        ),
        txt(112, 188, "10.0.3.1", "blue", 42),
        txt(595, 188, "10.0.3.2", "blue", 42),
      ),
      row("A quer chegar a E. Que gateway fica na tabela de A?"),
      row("D é o antecessor de E. C é o primeiro vizinho.", 1),
      eq("Gateway em A = 10.0.3.2", 2),
    ],
    [
      "Já conheces o caminho até E. Agora põe-te no lugar de A. A interface de A no primeiro troço tem o endereço terminado em um. A de C termina em dois. A gateway é o próximo router a quem entregas o pacote. Que endereço escreverias para chegar a E? E que letra estava na coluna do antecessor de E?",
      "O antecessor de E é D. Ajuda a reconstruir o trajeto a partir do fim, mas A nem sequer está ligado a D. Para enviar o pacote, A precisa de o entregar ao primeiro vizinho, C.",
      "Escolhe o endereço de C na ligação que partilha com A. O endereço terminado em um é do próprio A. E continua a ser o destino do pacote IP, mesmo quando a trama segue para C.",
    ],
  ),
  q(
    "Gateway com custos inversos",
    [
      row("R1 procura 99.0.8.0/24, ligado a Z. Usa 100/C. Qual é a gateway?"),
      table([
        ["Vizinho de R1", "R1 até ao vizinho", "Vizinho até Z"],
        ["99.0.1.2", "100 Mbit/s", "10 Mbit/s"],
        ["99.0.2.2", "25 Mbit/s", "50 Mbit/s"],
      ]),
      row("Por cima, 1 + 10 = 11. Por baixo, 4 + 2 = 6.", 1),
      eq("Gateway em R1 = 99.0.2.2", 2),
    ],
    [
      "Vais resolver uma variante das perguntas de estado das ligações. A rede pedida está ligada ao router Z. Os dois percursos possíveis estão na tabela. Cada linha dá o endereço do vizinho do lado de R1 e as capacidades dos dois troços até Z. Qual é a gateway? Usa a capacidade em megabits por segundo.",
      "Na primeira linha cem a dividir por cem dá um e cem a dividir por dez dá dez. Na segunda, cem a dividir por vinte e cinco dá quatro e cem a dividir por cinquenta dá dois. A primeira ligação mais rápida pode enganar-te.",
      "Seis ganha a onze. O último troço de Z para a rede seria comum, portanto não altera a comparação. Copia o endereço do segundo vizinho. O enunciado só pediu a gateway.",
    ],
  ),
  q(
    "Duas árvores, dois objetivos",
    [
      fig(
        335,
        "Triângulo com AB e AC de custo 3 e BC de custo 1.",
        path("M235 246 L600 58 L965 246 Z", "muted"),
        at("1-1", path("M235 246 L600 58 L965 246", "green", 11)),
        at(2, path("M600 58 L235 246 L965 246", "orange", 11)),
        node(235, 246, "B"),
        node(600, 58, "A"),
        node(965, 246, "C"),
        txt(366, 98, "3"),
        txt(834, 98, "3"),
        txt(600, 287, "1", "ink", 40),
        at(1, txt(1330, 89, "De A, 3 para cada", "green")),
        at(2, txt(1330, 222, "Cabos, 3 + 1 = 4", "orange")),
      ),
      row("Quais são os melhores caminhos a partir de A?"),
      row("E se só quiseres ligar todos pelo menor custo total?"),
      row("Árvore de caminhos mínimos e árvore geradora mínima.", 2),
    ],
    [
      "Num triângulo consigo dar uma volta completa, um ciclo. Se tirar uma aresta, ainda ligo todos, sem ciclos. Tenho uma árvore geradora. Agora escolhe as duas ligações a manter em duas situações. Primeiro queres os caminhos mais baratos desde A. Depois tens de pagar cada cabo instalado uma única vez e queres a fatura mais baixa.",
      "Para ir de A a B pago três diretamente ou quatro via C. Para C é igual. Dijkstra escolhe os dois lados de cima. Esta árvore de caminhos mínimos tem custo total seis.",
      "Para poupar em cabos, mantém a base e só um dos lados de cima. Pagas quatro no total, embora um dos destinos fique agora a quatro de A. É uma árvore geradora mínima. A pergunta decide qual das duas procuras.",
    ],
  ),
  s(
    "Como é que A conhece o mapa?",
    [
      fig(
        325,
        "Cada router descreve as suas próprias ligações. Os anúncios permitem reconstruir o grafo.",
        node(122, 63, "A"),
        node(122, 252, "B"),
        line(122, 114, 122, 201),
        txt(184, 157, "6"),
        arrow(196, 63, 375, 63, "blue", 6),
        arrow(196, 252, 375, 252, "blue", 6),
        box(400, 10, 530, 106),
        box(400, 199, 530, 106),
        txt(665, 63, "A liga a B por 6"),
        txt(665, 252, "B liga a A por 6"),
        at(
          1,
          arrow(950, 63, 1155, 132, "green", 6),
          arrow(950, 252, 1155, 182, "green", 6),
          box(1175, 77, 465, 160, "green"),
          txt(1407, 157, "Mapa da área"),
        ),
      ),
      row("<b>Link State</b> · estado das ligações."),
      row(
        "<b>OSPF</b> · Open Shortest Path First. Cada router executa Dijkstra a partir de si próprio.",
        1,
      ),
    ],
    [
      "Temos usado uma vista aérea da rede. Na realidade, A só consegue observar diretamente as suas interfaces e os vizinhos que respondem do outro lado. Uma solução é cada router descrever a parte que conhece em primeira mão. Por exemplo, A anuncia que tem uma ligação a B com custo seis. Este princípio chama-se Link State, estado das ligações.",
      "O protocolo Open Shortest Path First, abreviado OSPF, segue esta ideia. Dentro de uma área, uma divisão da rede, os routers recolhem os anúncios e constroem o mesmo mapa quando tudo estabiliza. Cada um põe-se a si próprio na origem e executa Dijkstra. Com o mesmo mapa, A e B podem perfeitamente ter tabelas diferentes.",
    ],
  ),
  s(
    "Um anúncio atravessa a área",
    [
      fig(
        405,
        "A envia a versão 12 a B e C. D recebe a mesma versão por ambos os lados.",
        path("M170 201 L825 58 L1480 201 L825 344 Z", "muted", 4),
        at(
          1,
          arrow(225, 189, 769, 70, "blue", 9),
          arrow(225, 213, 769, 332, "blue", 9),
          txt(450, 73, "versão 12", "blue"),
          txt(450, 328, "versão 12", "blue"),
        ),
        at(
          2,
          arrow(881, 70, 1425, 189, "green", 9),
          arrow(881, 332, 1425, 213, "green", 9),
          txt(1190, 73, "versão 12", "green"),
          txt(1190, 328, "versão 12", "green"),
          txt(825, 201, "D instala uma só cópia"),
        ),
        node(170, 201, "A"),
        node(825, 58, "B"),
        node(825, 344, "C"),
        node(1480, 201, "D"),
      ),
      row("<b>Inundação</b> · cada vizinho difunde a novidade.", 1),
      row("O número de sequência distingue versões da mesma informação.", 2),
    ],
    [
      "Se A só consegue falar diretamente com B e C, como é que D descobre uma alteração do outro lado? Imagina que A acabou de atualizar o custo de uma interface. Para distinguir este anúncio do anterior, atribui-lhe o número de sequência doze.",
      "A envia a novidade aos dois vizinhos. B e C comparam com a versão que tinham guardada. Sendo mais recente, guardam-na e fazem-na seguir pelas restantes ligações. É assim que funciona a inundação, em inglês flooding, neste exemplo de ligações ponto a ponto.",
      "D recebe duas cópias. A primeira atualiza o mapa. A segunda já não traz novidade e não desencadeia outra vaga. Se mais tarde reaparecer a versão onze, D também não volta atrás. Compara sempre versões do mesmo anúncio.",
    ],
  ),
  q(
    "Falhou a ligação entre B e D",
    [
      map(
        { fixed: "" },
        [],
        line(608, 48, 661, 102, "red", 10),
        line(608, 102, 661, 48, "red", 10),
        side(62, "De A até E"),
        side(155, "Antes, custo 6"),
        at(1, side(266, "Via C e D"), side(346, "2 + 6 + 1 = 9")),
        at(2, side(440, "Via C     2 + 7 = 9", "green")),
      ),
      row("Com a falha já conhecida, quanto custa ir a E? Há empate?"),
    ],
    [
      "Em OSPF os vizinhos enviam mensagens Hello periodicamente. Se passar o intervalo de deteção sem receber nenhuma, o router pode declarar o vizinho perdido. Os routers afetados difundem a alteração e os restantes refazem as contas. Imagina que B e D perderam a ligação direta. Tenta encontrar todos os caminhos mínimos de A a E depois de a rede estabilizar.",
      "O atalho por B deixou de servir. Ainda posso ir de A a C por dois, de C a D por seis e de D a E por um. O custo é nove.",
      "Também posso ir de C diretamente para E. Dois mais sete dá os mesmos nove. Ambos começam em C, portanto há dois caminhos mínimos, mas em A há só um próximo salto para esses caminhos.",
    ],
  ),
  pausa(
    "Quanto pode subir o custo?",
    [
      row(
        "Ligações bidirecionais. Quanto pode subir o custo inteiro de X a D, inicialmente 2, mantendo X como único primeiro salto de custo mínimo de A para D?",
      ),
      fig(
        343,
        "A até X custa 2, A até Y custa 4, X até D custa 2 e Y até D custa 5. X e Y estão ligados por custo 3.",
        line(326, 171, 840, 58, "muted"),
        line(326, 171, 840, 285, "muted"),
        line(840, 58, 1354, 171, "muted"),
        line(840, 285, 1354, 171, "muted"),
        line(840, 58, 840, 285, "muted"),
        txt(559, 63, "2"),
        txt(559, 277, "4"),
        txt(1121, 63, "2 + Δ", "orange"),
        txt(1121, 277, "5"),
        txt(893, 170, "3"),
        node(326, 171, "A"),
        node(840, 58, "X"),
        node(840, 285, "Y"),
        node(1354, 171, "D"),
      ),
      row("Via X · mín(4 + Δ, 10). Via Y · mín(9, 9 + Δ).", 1),
      eq("4 + Δ < 9 · aumento máximo de 4", 2),
    ],
    [
      "O delta, este pequeno triângulo, representa o aumento do custo da ligação de X a D. Pode ser zero ou um inteiro positivo. A pergunta pede o aumento, e queremos que só X ganhe. Testa também percursos que mudam de ramo a meio.",
      "Começando por X, posso ir diretamente a D por quatro mais delta ou passar por Y, o que custa dez. Começando por Y, o ramo direto custa nove e o desvio por X custa nove mais delta. O melhor concorrente custa sempre nove.",
      "Para X ganhar sozinho, quatro mais delta tem de ficar estritamente abaixo de nove. Com quatro de aumento ainda custa oito. Com cinco haveria empate. O custo final da ligação passa de dois para seis, mas a pergunta pedia o aumento, que é quatro.",
    ],
  ),
  q(
    "Qual é a mensagem de Link State?",
    [
      opcoes(
        [
          "«Tenho uma ligação a C com custo 2.»",
          "«O meu melhor custo até à rede da Inês é 9.»",
          "«Para chegares à Inês, passa por mim e por D.»",
        ],
        "A",
        1,
      ),
      row("O mapa vem dos anúncios. A tabela é calculada localmente.", 2),
    ],
    [
      "O exame pode trocar uma palavra e fazer três descrições plausíveis parecerem iguais. Qual destas frases transporta a informação de que precisamos para reconstruir o grafo em Link State? Procura uma afirmação que possas transformar numa aresta concreta, sem teres de adivinhar o caminho seguido.",
      "É a primeira. Basta saber quem fala para desenhar as duas pontas da ligação e o respetivo custo. A terceira sugere um itinerário. A segunda dá um valor para o percurso inteiro, que pode esconder meia dúzia de ligações diferentes.",
      "Por isso um router que recebe o mapa ainda tem trabalho a fazer. Tem de calcular as suas rotas. Agora vamos aproveitar precisamente a segunda frase. Até onde conseguimos chegar se os vizinhos só nos disserem quanto lhes custa chegar a cada destino?",
    ],
  ),
];
