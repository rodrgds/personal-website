import {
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
} from "./kit";

const octet = (y: number, label: string, bits: string, split = 8) =>
  txt(270, y, label, "ink", 44, "end") +
  [...bits]
    .map((bit, i) => {
      const x = 320 + i * 165;
      const colour = i < split ? "blue" : "orange";
      return box(x, y - 47, 150, 94, colour) + txt(x + 75, y, bit, colour, 56);
    })
    .join("");

const weights = Array.from({ length: 8 }, (_, i) =>
  txt(395 + i * 165, 44, String(128 >> i), "muted"),
).join("");

export default [
  s(
    "Qual é a saída?",
    [
      fig(
        390,
        "A tem dois caminhos até B, um por cima e outro por baixo.",
        line(150, 195, 510, 195),
        line(510, 195, 850, 70),
        line(510, 195, 850, 320),
        line(850, 70, 1190, 195),
        line(850, 320, 1190, 195),
        line(1190, 195, 1530, 195),
        ...(
          [
            [150, 195, "A"],
            [510, 195, "R"],
            [850, 70, "X"],
            [850, 320, "Y"],
            [1190, 195, "Z"],
            [1530, 195, "B"],
          ] as const
        ).map(
          ([x, y, name]) => dot(x, y, 55, "ink") + txt(x, y, name, "paper"),
        ),
        arrow(225, 155, 432, 155, "blue"),
        txt(325, 99, "pacote", "blue"),
        at(
          1,
          arrow(575, 124, 760, 55, "orange"),
          arrow(575, 266, 760, 335, "orange"),
        ),
      ),
      row("R é um <b>router</b>. Recebe um pacote para B."),
      row("Que informação usa R para escolher entre X e Y?", 1),
    ],
    [
      "Até aqui conseguíamos entregar uma trama Ethernet dentro da rede local. Agora imagina que B está noutro edifício, noutra rede. Pelo meio há equipamentos que ligam redes diferentes. Cada um destes círculos interiores representa um router. O primeiro, a que chamei R, acaba de receber dados de A. Abre a trama e encontra lá dentro a unidade de dados da camada de rede, o pacote.",
      "O trabalho imediato de R é escolher uma saída. A isto chama-se reencaminhamento, ou forwarding. Como se descobriram os caminhos até B é outra pergunta, que vamos guardar para mais tarde. Para já, vou dar-te a tabela pronta. O que procuras nela? Há duas maneiras bem diferentes de montar este serviço.",
    ],
  ),
  q(
    "Em que circuito é que vai?",
    [
      row("Um circuito virtual foi estabelecido antes do envio."),
      row("Chega à entrada 2 um pacote com o número 7."),
      table([
        ["Entrada", "Circuito", "Saída", "Novo número"],
        ["1", "7", "3", "42"],
        ["2", "7", "1", "18"],
        ["2", "8", "3", "7"],
      ]),
      eq("Entra (2, 7) → sai (1, 18)", 1),
    ],
    [
      "Na primeira maneira, os routers combinam um caminho antes de a conversa começar. Fica uma linha guardada em cada router do caminho. É um circuito virtual, ou VC, de virtual circuit. Várias conversas podem partilhar o mesmo fio. Cada pacote traz um número curto que identifica o circuito naquela ligação. A chave da consulta é o par formado pela entrada e por esse número. Consegues dizer por onde sai o pacote e com que número?",
      "Só a segunda linha coincide nos dois campos. R usa a saída um e troca o sete por dezoito. Um exemplo de serviço com circuitos virtuais é o Frame Relay. Podes contratar um débito médio de quinhentos e doze quilobits por segundo e aproveitar o acesso de um vírgula noventa e dois megabits por segundo em rajadas. Se houver congestionamento, a rede pode descartar o excesso.",
    ],
  ),
  s(
    "Cada pacote traz o destino",
    [
      fig(
        300,
        "Duas consultas independentes para B, antes e depois de mudar a tabela de R.",
        ...[75, 225].map((y, i) => {
          const parts =
            txt(150, y, i ? "depois" : "antes", "ink") +
            box(330, y - 52, 380, 104) +
            txt(520, y, "destino B", "blue") +
            arrow(715, y, 875, y) +
            box(900, y - 52, 260, 104, "ink") +
            txt(1030, y, "R") +
            arrow(1170, y, 1370, y) +
            txt(1470, y, i ? "Y" : "X", "orange", 58);
          return i ? at(1, parts) : parts;
        }),
      ),
      row(
        "IP significa <i>Internet Protocol</i>. Cada pacote é um <b>datagrama</b>.",
      ),
      row("Se a tabela mudar, o próximo pode seguir por Y.", 1),
    ],
    [
      "A Internet usa a segunda maneira. O IP oferece um serviço sem ligação. Podes enviar o primeiro pacote sem estabelecer um circuito, mesmo que a camada de cima estabeleça uma ligação entre os dois terminais. Esse pacote, a que chamamos datagrama, leva o endereço do destino. R consulta a sua tabela para esse destino e envia o datagrama a X. A mesma entrada pode servir para dados de muitos remetentes.",
      "Entretanto, a ligação a X avariou e a tabela foi atualizada. O segundo datagrama para B segue por Y. Pode até chegar primeiro. O IP oferece um serviço de melhor esforço. Por si só não garante entrega, ordem, atraso máximo ou uma certa quantidade de bits por segundo. Vamos descobrir como se escreve o destino que torna esta consulta possível.",
    ],
  ),
  q(
    "Quantas redes vês?",
    [
      fig(
        385,
        "Duas redes Ethernet ligadas por dois routers com uma ligação entre eles.",
        line(105, 190, 205, 190),
        line(395, 190, 532, 190),
        line(688, 190, 992, 190),
        line(1148, 190, 1285, 190),
        line(1475, 190, 1575, 190),
        line(300, 145, 300, 75),
        line(1380, 145, 1380, 75),
        ...[105, 300, 1380, 1575].map((x) =>
          dot(x, x === 300 || x === 1380 ? 75 : 190, 29),
        ),
        ...[300, 1380].map(
          (x) =>
            box(x - 95, 145, 190, 90, "ink") + txt(x, 190, "switch", "ink", 41),
        ),
        ...[610, 1070].map(
          (x, i) =>
            box(x - 78, 128, 156, 124, "ink") +
            txt(x, 190, "R" + (i + 1)) +
            dot(x - 78, 190, 15, "orange") +
            dot(x + 78, 190, 15, "orange"),
        ),
        at(
          1,
          ...[
            [55, 505],
            [710, 970],
            [1175, 1625],
          ].map(
            ([l, r], i) =>
              line(l, 290, r, 290, "green", 8) +
              txt((l + r) / 2, 345, "rede " + (i + 1), "green"),
          ),
        ),
      ),
      row("Cada ponto laranja marca uma <b>interface</b> de router."),
      row("Há três sub-redes. A ligação entre routers conta.", 1),
    ],
    [
      "Um endereço IPv4, a versão quatro do IP, identifica uma interface, ou seja, uma ligação de um equipamento à rede. Aqui cada interface tem um endereço. Vamos chamar sub-rede ao conjunto de interfaces que partilham a mesma parte inicial do endereço e se conseguem contactar diretamente, sem passar por um router. Admitimos que cada switch liga uma só rede local. Imagina que cortas o desenho nos pontos laranja. Quantos pedaços ficam?",
      "Três. À esquerda tens dois computadores e uma interface de R1. À direita acontece o mesmo com R2. E no meio tens uma sub-rede só com duas interfaces, uma de cada router. Esta é fácil de esquecer quando estás a distribuir endereços.",
    ],
  ),
  s(
    "De 32 bits a quatro números",
    [
      row("192.168.6.<b>173</b> tem quatro octetos de 8 bits."),
      fig(
        255,
        "No último octeto, estão ativos os pesos 128, 32, 8, 4 e 1.",
        weights,
        octet(147, "173", "10101101"),
        at(
          1,
          ...[0, 2, 4, 5, 7].map((i) => dot(395 + i * 165, 228, 12, "orange")),
        ),
      ),
      eq("128 + 32 + 8 + 4 + 1 = 173", 1),
      row("Cada octeto pode ir de 0 a 255.", 2),
    ],
    [
      "Escrevemos os trinta e dois bits em quatro grupos de oito. A cada grupo chamamos octeto. Os pontos separam os grupos e cada número está em decimal. Vamos abrir o último. Para escrever cento e setenta e três em binário, começa pela esquerda. Cabe cento e vinte e oito? Cabe. Escreves um e sobram quarenta e cinco. Sessenta e quatro já não cabe. Escreves zero.",
      "Tiras trinta e dois e sobram treze. Saltas o dezasseis, tiras oito, depois quatro, depois um. Lê os pesos assinalados e confirma a soma. Usa este método sempre que precisares de ver onde dois endereços começam a diferir.",
      "Oito zeros dão zero. Oito uns dão duzentos e cinquenta e cinco. Tens duzentos e cinquenta e seis possibilidades por posição.",
    ],
  ),
  s(
    "Onde acaba a rede?",
    [
      row("Em CIDR, 192.168.6.173<b>/26</b> fixa os primeiros 26 bits."),
      fig(
        280,
        "Os dois primeiros bits de 173 completam o prefixo de 26 bits.",
        weights,
        octet(130, "173", "10101101", 2),
        txt(477, 232, "rede", "blue"),
        txt(1137, 232, "interface", "orange"),
      ),
      eq("26 = 8 + 8 + 8 + 2", 1),
      row("Máscara de rede <b>255.255.255.192</b>", 2),
    ],
    [
      "Os endereços da mesma sub-rede têm um início em comum, o prefixo. Na notação CIDR, do inglês Classless Inter-Domain Routing, a barra diz quantos bits formam esse prefixo. Lê este endereço como cento e noventa e dois, cento e sessenta e oito, seis, cento e setenta e três, barra vinte e seis. Onde fica o corte?",
      "Os três primeiros octetos já dão vinte e quatro bits. Faltam dois. Por isso, no último octeto, o um e o zero a azul ainda pertencem à rede. Só os seis bits a laranja variam dentro dela.",
      "A máscara escreve um em cada posição fixa e zero nas outras. Lemos duzentos e cinquenta e cinco em cada um dos três primeiros octetos. O último dá cento e vinte e oito mais sessenta e quatro, ou seja, cento e noventa e dois.",
    ],
  ),
  q(
    "A que rede pertence .173?",
    [
      row("192.168.6.173/26. Faz o E lógico, bit a bit."),
      fig(
        425,
        "A máscara preserva os dois primeiros bits do último octeto e limpa os seis restantes.",
        weights,
        octet(125, "endereço", "10101101", 2),
        octet(235, "máscara", "11000000", 2),
        at(1, line(315, 297, 1635, 297), octet(362, "rede", "10000000", 2)),
      ),
      eq("192.168.6.128/26", 1),
    ],
    [
      "Quero o endereço da rede, que é a primeira combinação do bloco. Põe o endereço por cima da máscara. Faz a operação E lógico, que também se chama AND. Em cada coluna, o resultado só é um quando os dois bits forem um. Nos três primeiros octetos, a máscara tem sempre uns e o endereço fica igual. Experimenta fazer as oito colunas que faltam. Que número te dá?",
      "Na primeira coluna tens um com um. Na segunda, zero com um. Daí para a frente há sempre um zero na máscara. Só sobrevive o peso cento e vinte e oito. O erro habitual é pôr o último octeto todo a zero, perdendo também os dois bits da rede.",
    ],
  ),
  q(
    "Quem pode usar o bloco?",
    [
      row("192.168.6.128/26, com um router. Quantos terminais?"),
      fig(
        260,
        "Entre a rede .128 e o broadcast .191 ficam 62 endereços atribuíveis.",
        box(65, 68, 295, 110, "orange"),
        txt(212, 123, ".128", "orange", 55),
        at(
          1,
          box(360, 68, 960, 110, "green"),
          txt(840, 123, ".129   até   .190", "green", 55),
          box(1320, 68, 295, 110, "orange"),
          txt(1467, 123, ".191", "orange", 55),
          txt(212, 224, "rede", "orange"),
          txt(840, 224, "interfaces", "green"),
          txt(1467, 224, "broadcast", "orange"),
        ),
      ),
      eq("2⁶ = 64     ·     128 + 64 − 1 = 191", 1),
      row("Com um router, sobram 62 − 1 = <b>61 terminais</b>.", 2),
    ],
    [
      "Nesta rede Ethernet há seis bits livres. Se puseres esses bits todos a um, obténs o broadcast dirigido, o endereço que designa todos os equipamentos dessa sub-rede. Tenta calcular esse endereço e quantos computadores podes ligar se precisares de uma interface para o router.",
      "Seis escolhas entre zero e um, independentes, dão dois elevado a seis, sessenta e quatro combinações. A primeira já conta. Começas em cento e vinte e oito e andas sessenta e três posições. A última é cento e noventa e um. Retiras a rede e o broadcast. Sobram sessenta e duas.",
      "Uma dessas sessenta e duas vai para o router. Restam sessenta e um terminais. Se o enunciado já contar todas as interfaces, evita descontar o router duas vezes.",
    ],
  ),
  q(
    "E se o corte mudar de octeto?",
    [
      row("172.22.77.203/20. Calcula rede e broadcast."),
      eq("Máscara 255.255.240.0", 1),
      fig(
        225,
        "O terceiro octeto avança de dezasseis em dezasseis. 77 está entre 64 e 79.",
        at(
          1,
          ...[32, 48, 64, 80, 96].map(
            (n, i) =>
              box(40 + 320 * i, 20, 320, 100, i === 2 ? "orange" : "blue") +
              txt(
                200 + 320 * i,
                70,
                n + " a " + (n + 15),
                i === 2 ? "orange" : "blue",
              ),
          ),
        ),
        at(
          2,
          arrow(950, 212, 950, 127, "orange"),
          txt(875, 180, "77", "orange"),
        ),
      ),
      eq("172.22.64.0  a  172.22.79.255", 2),
    ],
    [
      "Um colega diz que a rede é cento e setenta e dois, vinte e dois, setenta e sete, zero. Experimenta confirmar. Em que octeto é que os vinte bits acabam? E o que acontece às posições todas que vêm depois?",
      "Dezasseis bits enchem os dois primeiros octetos. Quatro uns seguidos de quatro zeros dão duzentos e quarenta no terceiro. Os quatro bits livres aí contam dezasseis possibilidades. Também podes obter esse salto fazendo duzentos e cinquenta e seis menos duzentos e quarenta.",
      "Setenta e sete fica entre os múltiplos sessenta e quatro e oitenta. O bloco começa em sessenta e quatro, zero. Acaba imediatamente antes de oitenta, zero, portanto em setenta e nove, duzentos e cinquenta e cinco. O quarto octeto varia por inteiro.",
    ],
  ),
  s(
    "Dividir ao meio, duas vezes",
    [
      fig(
        455,
        "Cada bit que passa a fazer parte do prefixo duplica o número de blocos.",
        ...[0, 1, 2].map((level) => {
          const w = 1560 / 2 ** level;
          return at(
            level,
            ...Array.from({ length: 2 ** level }, (_, i) => {
              const x = 60 + i * w;
              return (
                box(
                  x,
                  22 + level * 155,
                  w,
                  108,
                  level === 1 ? "orange" : "blue",
                ) +
                txt(
                  x + w / 2,
                  76 + level * 155,
                  level === 0
                    ? "192.168.6.0/24"
                    : "." + (i * 256) / 2 ** level + "/" + (24 + level),
                  "ink",
                  52,
                )
              );
            }),
          );
        }),
      ),
      row("Cada bit que fixas duplica o número de blocos.", 1),
      eq("2² = 4 blocos de 2⁶ = 64 endereços", 2),
    ],
    [
      "Temos agora uma barra vinte e quatro, com duzentos e cinquenta e seis endereços. Se um enunciado antigo te der uma rede de classe C sem máscara, é com este tamanho que começas. Queremos criar redes locais separadas para várias salas. Imagina que pegamos no primeiro dos oito bits que podíamos variar e o usamos para identificar a sala.",
      "Se esse bit for zero, ficamos na metade de baixo, de zero a cento e vinte e sete. Se for um, ficamos na metade de cima. Temos dois prefixos barra vinte e cinco. No desenho só escrevo o último octeto, porque os três primeiros continuam iguais.",
      "Fixamos mais um bit. As combinações zero zero, zero um, um zero e um um dão quatro redes barra vinte e seis. Verifica a conta ao contrário. Quatro vezes sessenta e quatro recupera os duzentos e cinquenta e seis endereços iniciais.",
    ],
  ),
  escolha(
    "São vizinhos para os dois?",
    "A tem 10.0.0.70/25 e B tem 10.0.0.20/26. Cada um aplica a sua própria máscara aos dois endereços. Quem considera que o outro pertence à sua sub-rede?",
    ["Só A", "Só B", "A e B", "Nenhum dos dois"],
    "A",
    "A usa o intervalo .0 a .127. B usa o intervalo .0 a .63.",
    [
      "Há duas máquinas no mesmo cabo, com máscaras diferentes. A pergunta é sobre a decisão local de cada uma. Escreve a resposta de A e a resposta de B em separado. Não precisas de prever se uma conversa inteira vai funcionar.",
      "A vê uma rede de cento e vinte e oito endereços. Tanto setenta como vinte caem no primeiro bloco. Para B, a fronteira seguinte aparece logo em sessenta e quatro. O endereço setenta já pertence ao bloco seguinte.",
      "Portanto, só A considera o outro local. Se usasses a máscara mais curta para as duas decisões, dirias ambos. Com a mais comprida, dirias nenhum. Cada máquina conhece a sua configuração e não recebe a máscara da outra juntamente com o endereço.",
    ],
  ),
  q(
    "Quantas salas de 30 lugares?",
    [
      row("10.4.8.0/24 · 30 PCs e uma interface de router por sala."),
      table(
        [
          ["Bloco", "Endereços", "Atribuíveis", "Chega para 31?"],
          ["/27", "2⁵ = 32", "30", "Não"],
          ["/26", "2⁶ = 64", "62", "Sim"],
        ],
        [0, 1, 2],
      ),
      eq("2<sup>26 − 24</sup> = 4 salas", 2),
    ],
    [
      "Quero tantas salas quantas for possível, todas com uma sub-rede própria. O truque é procurar o bloco mais pequeno que ainda sirva a uma sala. Quantas interfaces tens de numerar? Escolhe a potência de dois, escreve o prefixo e só depois calcula o número de salas.",
      "São trinta computadores mais uma interface de router. Uma barra vinte e sete deixa cinco bits, logo trinta e dois endereços. Dois estão reservados. Faltou exatamente um endereço e isso muda a resposta toda.",
      "Precisamos de seis bits livres. Trinta e dois menos seis dá o prefixo vinte e seis. Do vinte e quatro ao vinte e seis fixámos mais dois bits. Duas escolhas por bit dão quatro salas. Só teríamos oito salas se cada uma precisasse de trinta interfaces no total.",
    ],
  ),
  s(
    "Salas de tamanhos diferentes",
    [
      row("10.4.8.0/24. Uma interface de router por sala."),
      table(
        [
          ["Sala", "Terminais", "Com router e reservas", "Bloco mínimo"],
          ["A", "90", "90 + 1 + 2 = 93", "128 → /25"],
          ["B", "44", "44 + 1 + 2 = 47", "64 → /26"],
          ["C", "20", "20 + 1 + 2 = 23", "32 → /27"],
          ["D", "12", "12 + 1 + 2 = 15", "16 → /28"],
        ],
        [0, 1, 2, 2, 2],
      ),
      row("VLSM permite usar máscaras de comprimentos diferentes.", 2),
    ],
    [
      "Mudamos o pedido. Agora a sala A tem noventa terminais, a B quarenta e quatro, a C vinte e a D doze. Se copiássemos o tamanho da maior para todas, quanto espaço desperdiçávamos? Vamos dimensionar uma de cada vez.",
      "Para A precisamos de noventa e três posições, contando o router, a rede e o broadcast. Sessenta e quatro não chega. Cento e vinte e oito é dois elevado a sete. Guardamos sete bits livres e o prefixo fica com vinte e cinco. Quatro blocos desses exigiriam quinhentos e doze endereços.",
      "Repete a conta nas outras salas. Agora o total é só duzentos e quarenta. Esta técnica chama-se VLSM, de Variable Length Subnet Mask. Permite-nos encaixar redes de dimensões diferentes dentro do bloco original.",
    ],
  ),
  q(
    "Onde começa cada sala?",
    [
      row(
        "Distribui 10.4.8.0/24 por A, B, C e D, por esta ordem, sem deixar intervalos.",
      ),
      fig(
        200,
        "Os blocos consecutivos ocupam 128, 64, 32 e 16 posições e deixam 16 livres.",
        ...[0, 128, 192, 224, 240].map((n, i) => {
          const w = [128, 64, 32, 16, 16][i] * 6;
          const x = 72 + 6 * n;
          return (
            box(x, 18, w, 98, i === 4 ? "green" : i % 2 ? "orange" : "blue") +
            txt(x + w / 2, 67, ["A", "B", "C", "D", "?"][i]) +
            at(i < 2 ? 1 : 2, txt(x, 165, "." + n, "ink", 38))
          );
        }),
      ),
      table(
        [
          ["A · /25", "B · /26", "C · /27", "D · /28"],
          [".0 a .127", ".128 a .191", ".192 a .223", ".224 a .239"],
        ],
        [0, 2],
      ),
      row("Livre para expansão <b>10.4.8.240/28</b>", 2),
    ],
    [
      "Já tens os tamanhos. Agora escreve os quatro endereços de rede e identifica o espaço livre. Começa pelo maior e tenta encostar cada bloco ao anterior. Há uma condição importante. Neste último octeto, cada bloco tem de começar num múltiplo do seu tamanho. É o que significa ter os bits de interface a zero.",
      "A ocupa cento e vinte e oito endereços a partir de zero. B começa em cento e vinte e oito, um múltiplo de sessenta e quatro. Somando sessenta e quatro, chegamos ao início de C.",
      "C vai de cento e noventa e dois a duzentos e vinte e três. D usa as dezasseis posições seguintes. Sobram dezasseis, a partir de duzentos e quarenta. O limite seguinte é duzentos e cinquenta e seis, já fora deste octeto.",
    ],
  ),
  q(
    "D pode passar a 28 lugares?",
    [
      row(
        "D tem 10.4.8.224/28 e um router. Com .240/28 livre, pode crescer sem mudar os endereços atuais?",
      ),
      fig(
        265,
        "Os dois blocos vizinhos podem formar um bloco de 32 a começar em 224.",
        box(100, 10, 740, 96),
        txt(470, 58, "D   .224 a .239"),
        box(840, 10, 740, 96, "green"),
        txt(1210, 58, "livre   .240 a .255"),
        at(
          1,
          box(100, 150, 1480, 100, "orange"),
          txt(840, 200, "10.4.8.224/27", "orange", 55),
        ),
      ),
      eq("28 + 1 + 2 = 31 ≤ 32", 1),
      row("Nova máscara em D e no router <b>255.255.255.224</b>", 2),
    ],
    [
      "A direção da escola quer aumentar a sala D para vinte e oito computadores. Os endereços das outras salas ficam como estão e ninguém quer mudar o número dos computadores que já estão em D. Podemos aproveitar o espaço que deixámos livre? Faz a conta e confirma a fronteira do bloco.",
      "Precisamos de trinta e uma posições. As duas metades dão trinta e duas. E duzentos e vinte e quatro é sete vezes trinta e dois. Portanto, o bloco maior começa exatamente onde começava D. O broadcast passa de ponto duzentos e trinta e nove para ponto duzentos e cinquenta e cinco.",
      "Os endereços atribuídos continuam válidos. Mas é preciso atualizar a máscara em todos os participantes, incluindo o router. E se D precisasse de trinta e quatro computadores? Já exigia uma barra vinte e seis. As quatro salas pediriam cento e vinte e oito, sessenta e quatro, trinta e dois e sessenta e quatro endereços. São duzentos e oitenta e oito. Mesmo mudando tudo, faltava espaço. Uma solução seria obter outro bloco.",
    ],
  ),
  q(
    "Há espaço para mais uma rede?",
    [
      row(
        "10.7.2.0/25 · .0/27 e .96/27 já em uso. Cabem 35 terminais e um router na mesma sub-rede?",
      ),
      fig(
        290,
        "Os 64 endereços livres atravessam a fronteira dos dois blocos /26 possíveis.",
        ...["ocupado", "livre", "livre", "ocupado"].map(
          (t, i) =>
            box(60 + 390 * i, 73, 390, 98, t === "livre" ? "green" : "orange") +
            txt(255 + 390 * i, 122, t) +
            txt(60 + 390 * i, 35, "." + 32 * i, "ink", 41),
        ),
        at(
          1,
          ...[0, 1].map(
            (i) =>
              line(65 + 780 * i, 200, 835 + 780 * i, 200, "red", 8) +
              txt(450 + 780 * i, 250, "." + i * 64 + "/26", "red"),
          ),
        ),
      ),
      row("As duas /26 possíveis já têm uma parte ocupada.", 1),
      eq("/27 → 32 − 2 − 1 = 29 terminais", 2),
    ],
    [
      "Agora recebemos uma rede já meio preenchida. Temos sessenta e quatro posições livres seguidas, de trinta e dois a noventa e cinco. Para trinta e cinco terminais, mais o router e as duas reservas, precisamos de trinta e oito. Parece que cabe. Que endereço de rede escreverias na folha de exame?",
      "Precisamos de uma barra vinte e seis. Dentro desta barra vinte e cinco só há duas maneiras de a colocar. Ou começa em zero, ou começa em sessenta e quatro. Ambas chocam com uma reserva. Ponto trinta e dois barra vinte e seis identifica um endereço dentro da primeira metade.",
      "Sem mover ninguém, o maior bloco livre é uma barra vinte e sete, a começar em trinta e dois ou em sessenta e quatro. Cada um permite vinte e nove terminais. Para uma única rede de trinta e cinco, é impossível.",
    ],
  ),
  s(
    "Uma rota para quatro redes",
    [
      row("As quatro redes saem pelo mesmo router."),
      fig(
        408,
        "Os terceiros octetos de 8 a 11 partilham seis bits. Só os dois últimos variam.",
        ...[8, 9, 10, 11].map((n, i) => {
          const y = 52 + 100 * i;
          return (
            txt(275, y, "10.4." + n + ".0/24") +
            box(565, y - 41, 367, 82) +
            txt(748, y, "0 0 0 0 1 0", "blue", 48) +
            box(932, y - 41, 148, 82, "orange") +
            txt(1006, y, ["0 0", "0 1", "1 0", "1 1"][i], "orange", 48) +
            at(1, line(1090, y, 1170, y, "green"))
          );
        }),
        at(
          1,
          line(1170, 52, 1170, 352, "green"),
          arrow(1170, 202, 1260, 202, "green"),
          txt(1470, 202, "10.4.8.0/22", "green", 50),
        ),
      ),
      eq("8 + 8 + 6 = 22 bits em comum", 1),
    ],
    [
      "A escola ganhou mais três blocos. Vista de fora, chega-se a qualquer um dos quatro pelo mesmo router. Uma rota indica como chegar a um conjunto de destinos. Será que podemos dar uma só indicação? Vamos alinhar o terceiro octeto em binário. Oito, nove, dez e onze só se distinguem nas duas últimas posições.",
      "Conservamos os dezasseis bits dos dois primeiros octetos e os seis bits comuns do terceiro. Obtemos uma barra vinte e dois, que começa em dez, quatro, oito, zero e termina em dez, quatro, onze, duzentos e cinquenta e cinco. Chama-se agregação de rotas. Lá dentro, a escola continua a distinguir as salas. Lá fora basta uma entrada.",
    ],
  ),
  q(
    "Basta serem vizinhas?",
    [
      row(
        "Junta 10.4.9.0/24 e 10.4.10.0/24 numa única rota, sem incluir outros destinos.",
      ),
      fig(
        300,
        "O par 9 e 10 atravessa a separação entre as duas redes de prefixo 23.",
        ...[8, 9, 10, 11].map(
          (n, i) =>
            box(
              80 + 380 * i,
              20,
              380,
              100,
              i === 1 || i === 2 ? "blue" : "muted",
            ) + txt(270 + 380 * i, 70, "10.4." + n + ".0"),
        ),
        at(
          1,
          ...[8, 10].map(
            (n, i) =>
              box(80 + 760 * i, 156, 760, 100, "orange") +
              txt(460 + 760 * i, 206, "10.4." + n + ".0/23", "orange"),
          ),
        ),
      ),
      row("Uma /23 começa com o terceiro octeto par.", 1),
      row("A menor rota que cobre ambas inclui também 8 e 11.", 2),
    ],
    [
      "Desafio rápido. Se quatro redes barra vinte e quatro deram uma barra vinte e dois, duas devem dar uma barra vinte e três, certo? Escolhi precisamente as duas do meio. Antes de escrever uma resposta, vê qual é o último bit que ficaria livre no terceiro octeto.",
      "Numa barra vinte e três há sete bits fixos nesse octeto. O último só pode alternar entre zero e um. Por isso, os pares começam num número par. O nove vem emparelhado com o oito e o dez com o onze.",
      "O prefixo comum mais comprido destas duas redes é a barra vinte e dois que acabámos de calcular. Inclui mais dois blocos. Para cobrir exatamente o pedido, mantemos as duas rotas.",
    ],
  ),
  s(
    "Como se lê uma rota?",
    [
      row("Tabela do computador 10.4.8.12/25"),
      table(
        [
          ["Destino", "Máscara", "Gateway", "Interface"],
          ["10.4.8.0", "255.255.255.128", "0.0.0.0", "eth0"],
          ["10.4.9.0", "255.255.255.0", "10.4.8.2", "eth0"],
          ["0.0.0.0", "0.0.0.0", "10.4.8.1", "eth0"],
        ],
        [0, 0, 1, 2],
      ),
      row("A <b>gateway</b> é o router vizinho que recebe o pacote.", 1),
      row("A rota por omissão, <b>0.0.0.0/0</b>, aceita qualquer destino.", 2),
    ],
    [
      "Esta é uma versão reduzida da tabela que vês no laboratório com o comando route, espaço, menos ene. Aqui eth zero é a interface Ethernet. Na primeira linha os zeros na coluna gateway significam entrega direta. Para dez, quatro, oito, vinte, por exemplo, o destinatário já é vizinho.",
      "Para a rede dez, quatro, nove, zero, a tabela manda entregar o pacote ao router de endereço dez, quatro, oito, dois. Esse intermediário, ou gateway, é o próximo salto e tem de estar ao nosso alcance. Se aparecer uma coluna de flags, G indica que usas uma gateway e H uma rota para um só endereço.",
      "Na última linha a máscara tem zero bits fixos. É a rota por omissão, também chamada default. Usamo-la se nenhuma rota mais específica servir.",
    ],
  ),
  q(
    "Qual das quatro linhas ganha?",
    [
      row("Destino 10.4.9.134. Os routers são vizinhos."),
      table([
        ["Destino", "Próximo salto"],
        ["0.0.0.0/0", "10.4.8.1"],
        ["10.4.8.0/22", "10.4.8.2"],
        ["10.4.9.128/25", "10.4.8.3"],
        ["10.4.9.192/26", "10.4.8.4"],
      ]),
      row("Coincidem /0, /22 e /25.", 1),
      eq("10.4.9.128/25 → 10.4.8.3", 2),
    ],
    [
      "Quando há várias hipóteses, aplicamos a regra do prefixo mais longo, em inglês longest prefix matching. Primeiro eliminamos as redes a que o destino não pertence. Se uma entrada vier com bits de máquina a um, aplica a máscara aos dois lados antes de comparar. Só depois escolhemos o maior comprimento entre as restantes. Faz as duas operações para dez, quatro, nove, cento e trinta e quatro. Qual é o próximo salto?",
      "A rota por omissão aceita tudo. Uma barra trinta e dois, no outro extremo, só aceitaria um endereço exato. A barra vinte e dois inclui os terceiros octetos de oito a onze. A barra vinte e cinco abrange de cento e vinte e oito a duzentos e cinquenta e cinco no último octeto da rede nove. A barra vinte e seis só começa em cento e noventa e dois.",
      "Ganham os vinte e cinco bits coincidentes. Entregamos ao vizinho dez, quatro, oito, três. Escolher logo o maior número depois da barra teria dado a resposta errada.",
    ],
  ),
  q(
    "Direto, por um router ou sem rota?",
    [
      row("Para onde vão 10.4.9.60 e 10.4.9.200?"),
      table([
        ["Destino", "Gateway", "Interface"],
        ["10.4.9.128/25", "0.0.0.0", "eth0"],
        ["10.4.8.0/24", "10.4.9.129", "eth0"],
        ["0.0.0.0/0", "10.4.9.130", "eth0"],
      ]),
      eq("10.4.9.60 → 10.4.9.130", 1),
      eq("10.4.9.200 → entrega direta", 2),
    ],
    [
      "Lê a tabela como se fosses o router a receber dois datagramas. Em cada caso, quero o endereço do vizinho a quem vais entregar o pacote. Se o próprio destinatário for vizinho, diz o endereço dele. E pensa no que aconteceria se alguém apagasse a última linha.",
      "O sessenta fica fora da metade que começa em cento e vinte e oito. A segunda linha também falha, porque o terceiro octeto teria de ser oito. Resta a rota por omissão, via ponto cento e trinta. Sem essa rota, o router descartava este pacote por falta de caminho.",
      "Já o duzentos pertence à primeira rede. O gateway a zeros indica que o próprio ponto duzentos recebe a trama. Retirar a rota por omissão não mudava esta entrega.",
    ],
  ),
  q(
    "Como montar a tabela de R2?",
    [
      row(
        "R2 usa o último IP útil de cada VLAN no tronco eth0. As redes são 10.4.8.0/25 e 10.4.8.128/26.",
      ),
      row(
        "Na eth1, R2 liga a R1 pela rede 10.4.9.48/30. R1 tem o menor IP útil e dá acesso ao exterior.",
      ),
      table(
        [
          ["Destino", "Gateway", "Saída de R2"],
          ["10.4.8.0/25", "Direta", "eth0 · .126"],
          ["10.4.8.128/26", "Direta", "eth0 · .190"],
          ["10.4.9.48/30", "Direta", "eth1 · .50"],
          ["0.0.0.0/0", "10.4.9.49", "eth1 · .50"],
        ],
        [0, 1, 1, 2, 3],
      ),
    ],
    [
      "Começa pelas redes diretamente ligadas. Depois procura a saída para o resto do mundo. Em cada linha, quero a rede de destino, a gateway se houver uma e a interface de saída com o último octeto do seu endereço. A que vizinho deve R2 entregar um pacote para a Internet?",
      "O mesmo cabo transporta duas VLANs. O router usa uma interface lógica por VLAN, cada uma com o seu IP. Os endereços de difusão são ponto cento e vinte e sete e ponto cento e noventa e um. Recua uma posição em cada um. São também estes os endereços que os computadores de cada VLAN podem usar como gateway.",
      "A barra trinta deixa dois bits livres. Ponto quarenta e oito é a rede e cinquenta e um é o broadcast. Sobram quarenta e nove para R1 e cinquenta para R2.",
      "Na rota por omissão escreve o endereço do vizinho R1, ponto quarenta e nove. Se todas as redes remotas saem por ele, chega esta linha. Só precisas de acrescentar rotas mais específicas para as exceções.",
    ],
  ),
  pausa(
    "Ainda cabe uma sala grande?",
    [
      row(
        "Em 10.8.0.0/24 já se usam 10.8.0.64/26 e 10.8.0.192/27. Precisamos de uma só sub-rede para 61 computadores e um router. Indica todas as opções mínimas.",
      ),
      fig(
        169,
        "Os blocos 64 a 127 e 192 a 223 estão ocupados.",
        ...[0, 1, 2, 3, 4, 5, 6, 7].map(
          (i) =>
            box(
              40 + 200 * i,
              19,
              199,
              76,
              [2, 3, 6].includes(i) ? "orange" : "muted",
            ) +
            txt(
              139 + 200 * i,
              57,
              [2, 3, 6].includes(i) ? "usado" : "livre",
              "ink",
              39,
            ) +
            txt(40 + 200 * i, 135, "." + i * 32, "ink", 36),
        ),
      ),
      row("61 + 1 + 2 = 64 endereços · prefixo /26", 1),
      row("Inícios possíveis · .0, .64, .128 e .192", 2),
      eq("10.8.0.0/26 ou 10.8.0.128/26", 3),
    ],
    [
      "Vamos voltar à planta das salas. Cada retângulo representa trinta e dois endereços. A sala precisa de uma interface do router para além dos computadores. Encontra todas as soluções que desperdiçam o mínimo de espaço, sem mudar os blocos existentes.",
      "São sessenta e duas interfaces. Somam-se os endereços de rede e de difusão. Sessenta e quatro posições correspondem a seis bits para a parte local. O prefixo é vinte e seis.",
      "Procuro blocos completos de sessenta e quatro, alinhados em múltiplos de sessenta e quatro. O bloco que começa em sessenta e quatro está ocupado. O que começa em cento e noventa e dois inclui uma zona ocupada.",
      "Restam dois candidatos, de zero a sessenta e três e de cento e vinte e oito a cento e noventa e um. A zona livre no fim só tem trinta e dois endereços. Não a posso colar a outra zona livre para formar uma só sub-rede.",
    ],
  ),
  q(
    "A última vaga no laboratório",
    [
      row("Em 10.4.9.128/25, reserva .128/26. O resto é do laboratório."),
      row(
        "Já há um router e 24 computadores no laboratório. Qual é o broadcast? Quantos mais cabem?",
      ),
      eq("10.4.9.192/26  →  10.4.9.255", 1),
      eq("64 − 2 − 1 − 24 = 37", 2),
      row("O intervalo atribuível vai de .193 a .254.", 2),
    ],
    [
      "Vamos fechar o plano da escola. A rede que nos deram já começa a meio do octeto. Desenha a faixa completa, risca a reserva e escreve o prefixo do laboratório. Depois responde às duas perguntas. Repara na palavra mais. Aqui já há gente a trabalhar.",
      "O bloco original vai de cento e vinte e oito a duzentos e cinquenta e cinco. A reserva leva as primeiras sessenta e quatro posições, até cento e noventa e um. Sobra uma barra vinte e seis a começar em cento e noventa e dois. O último endereço continua a ser o broadcast.",
      "Dos sessenta e quatro tiramos as duas extremidades, uma interface de router e os vinte e quatro computadores instalados. Cabem mais trinta e sete. Agora que sabemos a quem entregar um pacote, falta descobrir como o pôr no fio.",
    ],
  ),
];
