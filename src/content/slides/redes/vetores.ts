import {
  escolha,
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

function router(x: number, y: number, name: string) {
  return dot(x, y, 48, "blue") + txt(x, y, name, "paper", 44);
}

function chain() {
  return fig(
    157,
    "Cadeia A, B, C, D com ligações de custos 2, 1 e 4.",
    line(130, 92, 1550, 92, "muted"),
    ...["A", "B", "C", "D"].map((n, i) => router(129 + 474 * i, 92, n)),
    txt(366, 43, "2"),
    txt(840, 43, "1"),
    txt(1314, 43, "4"),
  );
}

// Local address on the left of each link. Advertisements travel towards R1.
function offers(costs: number[], advertised: number[]) {
  return fig(
    364,
    "R1 tem três vizinhos. Os anúncios chegam da direita e o custo local está sobre cada ligação.",
    box(10, 24, 210, 316),
    txt(115, 182, "R1", "blue", 57),
    ...[7, 8, 9].map((net, i) => {
      const y = 65 + i * 117;
      return [
        txt(377, y, "110.0." + net + ".1", "muted", 42),
        line(534, y, 915, y, "blue", 5),
        txt(725, y - 36, String(costs[i]), "blue", 46),
        txt(1075, y, "110.0." + net + ".2", "ink", 42),
        arrow(1403, y, 1240, y, "orange", 7),
        txt(1545, y, "D = " + advertised[i], "orange", 43),
      ].join("");
    }),
  );
}

export default [
  s(
    "Uma lista em vez do mapa",
    [
      row("O router B anuncia o seu <b>vetor de distâncias</b>."),
      table([
        ["Destino y", "A", "B", "C", "D"],
        ["Custo a partir de B", "2", "0", "1", "5"],
      ]),
      eq("D<sub>B</sub> = [2, 0, 1, 5]", 1),
      row(
        "D<sub>B</sub>(D) = 5 · de B até D, o melhor custo conhecido é 5.",
        2,
      ),
    ],
    [
      "Imagina que pergunto ao meu vizinho B quanto lhe custa chegar a cada destino. B responde com uma lista. Até A custa dois, até si próprio custa zero, até C custa um e até D custa cinco. Não me contou quais são as ligações pelo caminho. É esta a informação trocada num protocolo de vetor de distâncias, ou Distance Vector.",
      "Vetor aqui significa só uma lista ordenada de valores. D com um B em baixo é o vetor visto a partir de B. Precisamos de saber a ordem dos destinos. Vamos usar A, B, C e D.",
      "Para pedir uma única entrada, escrevo o destino entre parênteses. Lê da esquerda para a direita. O índice diz quem fez a estimativa. O argumento diz aonde queremos chegar.",
    ],
  ),
  s(
    "A conta de Bellman-Ford",
    [
      fig(
        285,
        "O router x escolhe um vizinho v e compra o primeiro troço até ele. O vizinho anuncia o custo restante até y.",
        router(145, 155, "x"),
        router(744, 155, "v"),
        router(1525, 155, "y"),
        arrow(209, 155, 685, 155, "blue", 7),
        txt(447, 76, "c(x, v)", "blue"),
        line(807, 155, 1460, 155, "orange", 6, true),
        txt(1133, 76, "Dᵥ(y)", "orange"),
        txt(447, 244, "ligação direta"),
        txt(1133, 244, "resto do percurso"),
      ),
      row("Para cada vizinho v, soma as duas parcelas.", 1),
      eq(
        "D<sub>x</sub>(y) ← min<sub>v</sub> { c(x, v) + D<sub>v</sub>(y) }",
        2,
      ),
      row("Guarda o vizinho que dá o mínimo como próximo salto.", 2),
    ],
    [
      "Estás em x e queres chegar a y. Qualquer percurso tem de começar por algum vizinho, a que vou chamar v. Até v pagas o custo da ligação direta, c de x a v. A linha tracejada é a parte que não vês. Para essa parte usas o valor que v anunciou para y.",
      "Somas o teu primeiro troço ao resto do percurso. Fazes uma soma destas por vizinho, sempre para o mesmo destino. Se v for o próprio destino, o resto custa zero.",
      "Esta é a regra de Bellman-Ford. A seta lê-se «atualiza». O v por baixo do mínimo manda experimentar todos os vizinhos. O menor total fica como nova estimativa. O vizinho que o deu diz-te por onde sair.",
    ],
  ),
  q(
    "O vizinho mais barato muda?",
    [
      row("Em A, chegar a B custa 2 e chegar a C custa 5."),
      table([
        ["Quem anuncia", "Até X", "Até Y"],
        ["B", "6", "4"],
        ["C", "2", "3"],
      ]),
      row("Preenche [próximo salto | custo] para X e para Y."),
      eq("X · min(2 + 6, 5 + 2) = 7   →   [C | 7]", 1),
      eq("Y · min(2 + 4, 5 + 3) = 6   →   [B | 6]", 2),
    ],
    [
      "A e os seus vizinhos já trocaram informação. A tabela mostra os valores recebidos em A, ainda sem somar o primeiro troço. Escreve duas entradas no formato que aparece em alguns exames. Dentro dos parênteses retos, à esquerda da barra vai o próximo salto e à direita vai o custo total.",
      "Na coluna X, por B pagas dois mais seis, oito. Por C pagas cinco mais dois, sete. A ligação até C é a mais cara das duas, mas para este destino compensa.",
      "Na coluna Y, por B pagas seis e por C pagas oito. Ganha B, apesar de C anunciar o menor valor nessa coluna. A decisão é tomada destino a destino. Uma linha do vetor pode ganhar numa coluna e perder noutra.",
    ],
  ),
  s(
    "Antes da primeira troca",
    [
      chain(),
      table(
        [
          ["Origem ↓   Destino →", "A", "B", "C", "D"],
          ["A", "0", "2", "∞", "∞"],
          ["B", "2", "0", "1", "∞"],
          ["C", "∞", "1", "0", "4"],
          ["D", "∞", "∞", "4", "0"],
        ],
        [0, 1, 1, 1, 1],
      ),
      row("Ronda 0 · só se conhecem as ligações diretas.", 1),
    ],
    [
      "Vamos observar a rede inteira durante algumas trocas. Cada router conhece apenas as suas ligações diretas. Na folha vou empilhar os quatro vetores, um por linha, para conseguires seguir a experiência. A tabela completa existe aqui para nós. Nenhum router precisa de a receber inteira.",
      "Lê a diagonal. Cada nó chega a si próprio a custo zero. B conhece A por dois e C por um. Ainda não sabe chegar a D e por isso escreve infinito. Em cada ronda todos enviam a linha que tinham no início da ronda e só depois fazem contas. Esta sincronização serve para podermos resolver o exercício à mão. Na rede real as mensagens podem chegar a instantes diferentes.",
    ],
  ),
  q(
    "A já chega a D numa ronda?",
    [
      chain(),
      row("B envia [2, 0, 1, ∞] a A. C envia [∞, 1, 0, 4] a B."),
      row("Que vetores ficam em A e em B após esta troca?"),
      eq("A · [0, 2, 2 + 1, ∞] = [0, 2, 3, ∞]", 1),
      eq("B · [2, 0, 1, 1 + 4] = [2, 0, 1, 5]", 2),
    ],
    [
      "Usa a ordem A, B, C, D. Cada nó recebe os anúncios de todos os vizinhos. Mostro só os dois que trazem novidades a A e B. No fim desta primeira ronda, já consegue A preencher a entrada para D? Calcula as duas linhas antes de responder.",
      "A aprende que C está a dois mais um, três. Para D, B ainda anunciou infinito. Somar dois a infinito continua a dar infinito. Por isso A ainda não sabe sair para D.",
      "Entretanto B recebeu o quatro de C e somou o custo um da sua ligação. B já sabe ir até D por cinco. Mas a mensagem que enviou a A saiu antes desta conta. Usar o cinco em A na mesma ronda seria adiantar informação.",
    ],
  ),
  q(
    "Quando é que a rede estabiliza?",
    [
      chain(),
      row("Fim da ronda 1 · B conhece D por 5 e C conhece A por 3."),
      row("Quanto falta propagar até às pontas da cadeia?"),
      eq("Ronda 2 · D<sub>A</sub>(D) = 2 + 5 = 7", 1),
      eq("Ronda 2 · D<sub>D</sub>(A) = 4 + 3 = 7", 1),
      row("Ronda 3 · nenhum custo muda. Houve convergência.", 2),
    ],
    [
      "Na outra metade da rede, C já aprendeu a chegar a A pelo vizinho B. Custa um mais dois, três. No início da segunda troca faltam apenas as duas pontas conhecerem-se. Escreve o que vão aprender e pensa se uma terceira troca ainda consegue melhorar algum valor.",
      "A recebe o cinco de B e soma dois. D recebe o três de C e soma quatro. Ambos chegam a sete. Confirma pelo desenho. De uma ponta à outra atravessamos as três ligações, dois mais um mais quatro.",
      "Já no fim da segunda ronda todos têm os custos mínimos. A terceira só confirma que nada muda. Chamamos convergência a esta estabilização. Aqui só há um caminho simples entre cada par de nós, por isso é fácil conferir o resultado.",
    ],
  ),
  q(
    "Exame de janeiro de 2026",
    [
      row("R1 procura 200.0.0.0/24. Indica a gateway e o custo (IP,c)."),
      offers([3, 6, 4], [11, 7, 8]),
      row("3 + 11 = 14     ·     6 + 7 = 13     ·     4 + 8 = 12", 1),
      eq("110.0.9.2,12", 2),
    ],
    [
      "Aqui tens os dados da pergunta vinte do exame de janeiro de dois mil e vinte e seis. Coloquei as três ligações em linhas. Do lado esquerdo tens as interfaces de R1. À direita estão os vizinhos. A azul tens os custos das ligações e a laranja o que cada vizinho anuncia para o mesmo prefixo. Escreve o IP da gateway, uma vírgula e o custo, sem espaços.",
      "Na rede sete pagas três mais onze. Na rede oito pagas seis mais sete. Na rede nove pagas quatro mais oito. O anúncio sete era o menor, mas o total treze perde para doze.",
      "Na terceira linha escolhe a ponta do vizinho, terminada em dois. A ponta terminada em um pertence a R1. A vírgula separa o endereço do custo doze.",
    ],
  ),
  q(
    "Mudou só uma ligação",
    [
      row("R1 procura 200.0.0.0/24. Qual é a nova gateway e o custo?"),
      offers([3, 6, 9], [11, 7, 8]),
      row("Via 110.0.9.2 custa agora 9 + 8 = 17.", 1),
      eq("min(14, 13, 17) = 13   →   110.0.8.2,13", 2),
    ],
    [
      "Agora o custo da terceira ligação passou de quatro para nove. Os últimos anúncios recebidos são os mesmos. Imagina que ainda tens na tabela o doze do exercício anterior. O que deve fazer R1 com essa entrada? Volta a calcular a gateway e o custo.",
      "O doze dependia de uma ligação que já não custa quatro. Pela mesma saída agora pagarias nove mais oito, dezassete. Seria um erro comparar o dezassete com o antigo doze e manter o mais baixo. Aquela opção deixou de existir.",
      "Refaz o mínimo com os três valores atuais. A segunda linha ganha por treze. A mudança começou na ligação local. Para esta decisão, R1 nem precisou de esperar que chegasse um vetor novo.",
    ],
  ),
  s(
    "Quando a notícia chega tarde",
    [
      fig(
        265,
        "A chega à rede N por B. A ligação de B a N falha e B ainda recebe o antigo custo de A.",
        line(175, 133, 835, 133),
        line(835, 133, 1450, 133),
        router(175, 133, "A"),
        router(835, 133, "B"),
        box(1450, 75, 150, 116),
        txt(1525, 133, "N"),
        txt(505, 80, "1"),
        txt(1160, 80, "1"),
        at(
          1,
          line(1125, 98, 1195, 168, "red", 11),
          line(1125, 168, 1195, 98, "red", 11),
          arrow(245, 217, 765, 217, "orange", 7),
          txt(505, 174, "ainda custa 2", "orange", 39),
        ),
      ),
      row("Antes da falha, B chega a N por 1. A chega por 2."),
      row("B perde N e aceita o anúncio antigo de A.", 1),
      eq("B calcula 1 + 2 = 3. A envia a B e B a A.", 2),
    ],
    [
      "Nesta pequena rede, N é um prefixo e só há uma saída para ele. B chega lá por um. A aprende o anúncio de B e soma mais um. Vamos usar a versão simples do vetor de distâncias, em que A anuncia a todos o valor dois, mesmo ao vizinho de quem o aprendeu.",
      "Corta-se a ligação a N. Antes de A receber o aviso, chega a B uma mensagem de A que diz que ainda consegue chegar a N por dois. O vetor não diz que esse percurso passava pelo próprio B.",
      "B acredita que descobriu uma alternativa por três e escolhe A. Mas A continua a escolher B. Um pacote para N vai andar entre ambos até expirar o seu limite de saltos. Temos um ciclo de encaminhamento.",
    ],
  ),
  q(
    "Até onde sobe o contador?",
    [
      row("A e B distam 1. N está isolada. B anuncia 3 a A."),
      table(
        [
          ["Quem recebe", "Conta para N", "Novo anúncio"],
          ["A", "1 + 3", "4"],
          ["B", "1 + 4", "5"],
          ["A", "1 + 5", "6"],
        ],
        [0, 1, 1, 1],
      ),
      row("Contagem até ao infinito · cada lado acredita no outro.", 1),
      row("<b>Poison reverse</b> · se A usa B, anuncia ∞ a B para N.", 2),
    ],
    [
      "Mantém a falha. A só ouve B e B só ouve A. Calcula os três anúncios seguintes se forem falando à vez. Há alguma razão para os valores pararem de subir, enquanto cada número finito for aceite como um percurso válido?",
      "A ouve três e soma um. B ouve quatro e soma um. A ouve cinco e soma um. Nenhuma destas rotas existe. É a contagem até ao infinito. O limite de saltos de um pacote elimina esse pacote, mas não corrige as tabelas.",
      "Podemos prevenir este ciclo de dois routers. Se A usa B para chegar a N, anuncia especificamente a B que o seu custo para N é infinito. Chama-se poison reverse. Assim B não se fia em A para regressar a si próprio. Ciclos maiores ainda podem acontecer.",
    ],
  ),
  q(
    "RIP aceita mais um salto?",
    [
      row(
        "<b>RIP</b> · Routing Information Protocol. Usa vetores de distâncias e conta saltos.",
      ),
      row(
        "O vizinho anuncia 15. A ligação até ele acrescenta 1. É uma rota utilizável?",
      ),
      eq("15 + 1 = 16   →   destino inacessível", 1),
      row(
        "Anúncios periódicos, em regra a cada 30 s, e atualizações quando há mudanças.",
        2,
      ),
    ],
    [
      "Um protocolo que usa esta família de algoritmos é o Routing Information Protocol, ou RIP. Com custo unitário, a distância conta saltos. Há um pormenor que precisas de conhecer para resolver a pergunta. O maior custo que o RIP aceita como alcançável é quinze. Se um vizinho já anuncia quinze, ainda consegues usar essa rota a partir daqui?",
      "Pagas mais uma unidade e obténs dezasseis. Para o RIP, dezasseis representa infinito. Isto põe um fim à contagem, mas também impede usar caminhos válidos que precisem de tantos saltos. Daí a limitação a redes pequenas.",
      "Os routers enviam anúncios periódicos, normalmente a cada trinta segundos. Uma alteração pode desencadear uma atualização antes do próximo período. Mesmo assim, conhecer a falha em toda a rede leva tempo.",
    ],
  ),
  escolha(
    "Quando é que A sabe?",
    "Rede estável · A ↔ B ↔ C ↔ D, custos 2, 1 e 5.<br>C atualiza o custo até D de 5 para 2. Que custo vê A até D após cada uma das duas primeiras rondas síncronas?",
    ["5 e 5", "8 e 5", "8 e 8", "5 e 8"],
    "B",
    "Na primeira troca, B anuncia a A o custo que tinha no início, 6.",
    [
      "Desenha a linha e escreve o custo de chegar a D ao lado de cada nó. Todos anunciam em simultâneo os valores que possuem no início da ronda e só depois usam o que receberam. A mudança ocorre imediatamente antes da primeira troca.",
      "Antes da alteração, C pagava cinco, B pagava seis e A pagava oito. C já conhece o novo dois. Na primeira troca manda dois a B, ao mesmo tempo que B ainda envia seis a A. B termina com três e A continua com oito.",
      "Na troca seguinte, B anuncia três. A soma os dois da sua ligação e chega a cinco. A resposta é oito e depois cinco. Se atualizasses os nós da direita para a esquerda, usando logo os novos valores na mesma ronda, obterias cinco cedo demais.",
    ],
  ),
  s(
    "Quando muda a administração",
    [
      row(
        "Um <b>sistema autónomo</b> (AS) reúne redes com uma política de encaminhamento comum.",
      ),
      fig(
        286,
        "O AS 30 anuncia um prefixo ao AS 20, que o anuncia ao AS 10 com o caminho 20, 30.",
        ...[10, 20, 30].map(
          (id, i) =>
            box(30 + 675 * i, 80, 265, 114) +
            txt(162 + 675 * i, 137, "AS " + id),
        ),
        at(
          1,
          arrow(1366, 137, 984, 137, "orange", 7),
          txt(1175, 65, "[30]", "orange"),
          arrow(690, 137, 309, 137, "orange", 7),
          txt(500, 65, "[20, 30]", "orange"),
          txt(840, 247, "Anúncio do prefixo 203.0.113.0/24"),
        ),
      ),
      row(
        "<b>BGP</b> · Border Gateway Protocol. O atributo AS_PATH regista os sistemas atravessados.",
        1,
      ),
    ],
    [
      "Até aqui uma organização podia escolher os custos das suas ligações. Quando o pacote sai da universidade e atravessa operadores diferentes, cada um decide a quem fornece trânsito e que rotas aceita. Um conjunto de redes sob uma política comum forma um sistema autónomo, em inglês Autonomous System, ou AS. Cada AS tem um número.",
      "Para trocar rotas entre sistemas autónomos usamos o Border Gateway Protocol, BGP. Segue o anúncio da direita para a esquerda. O AS trinta anuncia um prefixo seu. Ao voltar a anunciá-lo ao dez, o vinte acrescenta o seu número à frente. O campo AS_PATH fica com vinte e trinta. Os dados seguem no sentido contrário ao anúncio. Vês os sistemas por onde passariam, sem conhecer os routers dentro de cada um.",
    ],
  ),
  q(
    "O caminho mais curto ganha?",
    [
      row(
        "No AS 10, prefere clientes a fornecedores. Todos anunciam o mesmo prefixo.",
      ),
      table([
        ["Rota", "Recebida de", "AS_PATH"],
        ["A", "Fornecedor", "20  30"],
        ["B", "Cliente", "40  50  30"],
        ["C", "Cliente", "60  10  30"],
      ]),
      row("C contém o próprio AS 10. Rejeita-se por ciclo.", 1),
      eq("Ganha B · a política favorece o cliente.", 2),
    ],
    [
      "Imagina que estás no AS dez. Definiste uma preferência local maior para rotas de clientes do que para rotas de fornecedores. As três propostas são para a mesma rede. Sem exceções à deteção de ciclos, qual eliminas logo à partida? Entre as restantes, qual é que escolhes?",
      "A rota C já contém o número dez. Aceitá-la seria confiar num trajeto que volta ao nosso sistema autónomo. O BGP permite detetar isso ao ler o caminho de sistemas autónomos.",
      "Entre A e B, a preferência local que o exercício definiu favorece B. Um caminho com menos sistemas atravessados pode ganhar com preferências iguais, mas aqui a política decide antes. E contar sistemas autónomos nada te diz sobre quantos routers existem dentro de cada um.",
    ],
  ),
  s(
    "Uma trama a dar voltas",
    [
      fig(
        340,
        "Três switches em triângulo. Uma trama difundida pode voltar ao início até se bloquear uma porta.",
        path("M284 255 L751 80 M859 80 L1326 255 M1326 275 H284", "muted"),
        at(
          "1-1",
          arrow(287, 253, 750, 80, "orange", 9),
          arrow(860, 80, 1323, 253, "orange", 9),
          arrow(1310, 275, 302, 275, "orange", 9),
        ),
        at(
          2,
          line(1263, 241, 1263, 309, "red", 14),
          txt(807, 223, "porta bloqueada", "red", 43),
        ),
        ...[
          [230, 275, 2],
          [805, 60, 1],
          [1380, 275, 4],
        ].map(([x, y, id]) => bridge(x, y, id)),
      ),
      row("Ethernet · um switch é uma ponte com várias portas."),
      row(
        "<b>STP</b> · Spanning Tree Protocol. Mantém a rede ligada sem ciclos ativos.",
        2,
      ),
    ],
    [
      "Vamos descer à camada de ligação. Uma ponte, ou bridge, liga segmentos de uma rede local. Um switch Ethernet faz esse trabalho com várias portas. Estes três têm mais do que um caminho entre eles, o que dá jeito se um cabo falhar. Imagina agora uma trama de difusão a entrar no switch dois por uma porta de acesso.",
      "O switch envia cópias pelas restantes portas. Segue só uma. Vai ao um, depois ao quatro e regressa ao dois. A trama Ethernet não tem um contador de saltos que a faça expirar. As cópias podem continuar a circular e ocupar a rede.",
      "O Spanning Tree Protocol, STP, cria uma árvore ativa. Bloqueia a passagem de dados em certas portas, preservando a ligação física para uma eventual mudança da árvore.",
    ],
  ),
  s(
    "Eleger uma ponte raiz",
    [
      row("Cada ponte tem um identificador. Ganha o menor."),
      eq("(Y, d, X) = (raiz proposta, custo, emissor)", 1),
      table(
        [
          ["Mensagem", "O que a ponte 7 aprende"],
          ["(7, 0, 7)", "Ao começar, propõe-se a si própria."],
          ["(2, 0, 2)", "A ponte 2 tem identificador menor."],
          ["(1, 1, 4)", "A ponte 4 já conhece a ponte 1."],
        ],
        [1, 1, 2, 2],
      ),
      row("Se a porta até 4 custa 1, a ponte 7 fica a 1 + 1 = 2 da raiz 1.", 3),
    ],
    [
      "Para todos concordarem na mesma árvore, o STP começa por eleger uma ponte de referência, a raiz. Compara os identificadores das pontes. Primeiro conta a prioridade numérica, depois o endereço MAC em caso de empate. Nos desenhos, um único número resume o identificador completo.",
      "Uma mensagem de controlo destas chama-se Bridge Protocol Data Unit, ou BPDU. Vamos abreviá-las por três valores. Quem considero raiz, quanto me custa chegar lá e quem sou eu. No início, sete declara-se raiz a custo zero.",
      "Ao ouvir dois, sete prefere a raiz dois. Depois ouve a proposta de quatro. A raiz um ganha à dois mesmo que fique mais longe. Compara primeiro a raiz.",
      "Quatro anunciou distância um. Sete soma o custo da sua própria porta para quatro. Agora conhece um caminho de custo dois até à raiz um.",
    ],
  ),
  q(
    "Qual é a porta raiz de 7?",
    [
      tree(
        "1",
        at(
          1,
          txt(1290, 105, "Via 2     1 + 1 = 2"),
          txt(1290, 211, "Via 4     1 + 1 = 2"),
        ),
        at(
          2,
          txt(1290, 336, "Desempata o emissor", "green"),
          txt(1290, 425, "2 < 4", "green"),
          arrow(453, 419, 190, 290, "green", 9),
        ),
      ),
      row("Todas as portas custam 1. Por onde chega 7 à raiz 1?"),
      row("A <b>porta raiz</b> de 7 é a que aponta para 2.", 2),
    ],
    [
      "Cada ponte, exceto a raiz, escolhe a porta de menor custo total até à raiz. É a porta raiz. As pontes dois e quatro ligam diretamente à raiz um. Se houver empate no custo total, prefere a mensagem do emissor com menor identificador. Qual das portas de sete fica com este papel?",
      "Dois envia a mensagem um, um, dois. Quatro envia um, um, quatro. Em qualquer dos casos sete acrescenta uma unidade e chega ao total de dois. Empatam a raiz proposta e o custo.",
      "O emissor dois ganha ao quatro. A porta de sete virada para dois é a porta raiz. Se houvesse dois cabos para o mesmo emissor, compararíamos ainda os identificadores das portas emissoras e, se necessário, os das portas recetoras.",
    ],
  ),
  q(
    "Em que ponta se bloqueia?",
    [
      tree(
        "1",
        txt(1290, 70, "Segmento entre 4 e 7"),
        txt(1290, 171, "4 anuncia (1, 1, 4)"),
        txt(1290, 260, "7 propõe (1, 2, 7)"),
        at(
          1,
          txt(1290, 363, "Designada em 4", "green"),
          dot(838, 292, 15, "green"),
        ),
        at(2, txt(1290, 448, "Bloqueada em 7", "red"), blocked(594, 411)),
      ),
      row("Qual é a <b>porta designada</b> deste segmento?"),
      row("A porta de 7 para 4 não é raiz nem designada.", 2),
    ],
    [
      "Falta escolher quem representa cada segmento perante a raiz. Em cada ligação, compara o que as duas pontas podem anunciar. Ganha a melhor mensagem, primeiro pela raiz, depois pelo custo anunciado e depois pelo emissor. A porta vencedora chama-se designada. Decide agora qual é a porta designada entre quatro e sete e qual fica bloqueada.",
      "A raiz é a mesma. Quatro está a uma unidade da raiz e sete está a duas. Aqui comparamos o que cada um oferece ao segmento, sem adicionar o custo de atravessar o cabo. Ganha a porta de quatro. Pela mesma regra, a raiz ganha os dois segmentos a que está ligada, pois anuncia custo zero.",
      "Sete já tem porta raiz para dois. A sua porta para quatro também não ganhou a eleição deste segmento. Por isso fica bloqueada para dados. A porta de quatro continua designada e o cabo continua ligado.",
    ],
  ),
  q(
    "Um custo muda a árvore",
    [
      tree(
        "4",
        txt(1290, 66, "Portas 7 ↔ 2 custam 4"),
        txt(1290, 149, "Restantes portas a 1"),
        at(
          1,
          txt(1290, 254, "Por 2     1 + 4 = 5"),
          txt(1290, 335, "Por 4     1 + 1 = 2", "green"),
          arrow(577, 419, 840, 290, "green", 9),
        ),
        at(2, blocked(432, 409), txt(1290, 438, "7 bloqueia para 2", "red")),
      ),
      row("Escolhe a raiz, a porta raiz de 7 e a porta bloqueada."),
      row("Raiz 1 · porta raiz de 7 para 4 · bloqueio em 7 para 2.", 2),
    ],
    [
      "Última alteração. O cabo entre dois e sete tem agora custo quatro em ambas as pontas. Tudo o resto custa um. Reconstrói a árvore sem olhar para a resposta anterior. Qual é a raiz, por onde sai sete para chegar a ela e em que ponta de que cabo fica o bloqueio?",
      "A raiz continua a ser um. Dois e quatro continuam a uma unidade dela. Sete pagaria cinco via dois e paga dois via quatro. Escolhe a porta para quatro. O identificador mais baixo de dois só seria relevante num empate.",
      "No segmento entre dois e sete, dois oferece distância um e sete oferece dois. Dois fica com a porta designada. Sete bloqueia a sua porta para dois. Agora imagina uma trama de origem A a entrar em sete. Mesmo que seja difundida, só chega a dois pelo caminho quatro, um, dois. O switch dois aprende A na porta para um. Para preencher as tabelas, risca primeiro as ligações bloqueadas e segue cada trama pela árvore.",
    ],
  ),
  escolha(
    "Que porta escolhe a ponte 9?",
    "Em STP, a ponte 9 recebe pela porta P o anúncio (1, 4, 2) e pela Q o anúncio (1, 2, 5). As portas custam 1 e 3, respetivamente. Qual é a porta raiz e qual é o custo até à raiz?",
    ["Q · custo 2", "P · custo 4", "Q · custo 5", "P · custo 5"],
    "D",
    "Custos completos · pela P, 4 + 1. Pela Q, 2 + 3.",
    [
      "Lê cada mensagem como raiz proposta, distância do emissor à raiz e identificador do emissor. Temos só duas portas candidatas, com custos locais diferentes. Escreve a tua escolha e guarda o número que usaste para desempatar, se for preciso.",
      "As duas propostas apontam para a ponte um. À distância anunciada por cada vizinha somamos o custo da porta por onde a alcançamos. O resultado é cinco pelas duas portas.",
      "O empate resolve-se aqui pelo identificador da ponte emissora. A ponte dois vence a cinco. Ficamos com P e custo cinco. A distância anunciada já entrou na soma. Não a voltes a usar para desempatar. Com a rede local sem ciclos e as rotas IP calculadas, já podemos ver como é que uma aplicação usa tudo isto.",
    ],
  ),
];

function bridge(x: number, y: number, id: number) {
  return (
    box(x - 54, y - 44, 108, 88, "blue") + txt(x, y, String(id), "blue", 50)
  );
}

function tree(cost: string, ...parts: string[]) {
  return fig(
    510,
    "Pontes 1 no topo, 2 à esquerda, 4 à direita e 7 em baixo. Custos indicados junto a cada ligação.",
    path(
      "M461 87 L174 228 M174 282 L461 423 M569 423 L856 282 M856 228 L569 87",
      "muted",
      5,
    ),
    txt(272, 112, "1"),
    txt(754, 112, "1"),
    txt(272, 402, cost),
    txt(754, 402, "1"),
    bridge(515, 60, 1),
    bridge(120, 255, 2),
    bridge(910, 255, 4),
    bridge(515, 450, 7),
    ...parts,
  );
}

function blocked(x: number, y: number) {
  return (
    line(x - 19, y - 22, x + 19, y + 22, "red", 10) +
    line(x - 19, y + 22, x + 19, y - 22, "red", 10)
  );
}
