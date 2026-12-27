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

// A e B são os terminais. E e D designam as interfaces esquerda e direita de R.
const bench = (step = 0) =>
  fig(
    255,
    "A e B estão em redes diferentes. O router R tem a interface E à esquerda e D à direita.",
    line(215, 122, 663, 122),
    line(1017, 122, 1465, 122),
    box(55, 67, 160, 110),
    txt(135, 122, "A", "blue", 60),
    box(663, 67, 354, 110, "ink"),
    txt(840, 122, "R", "ink", 58),
    box(1465, 67, 160, 110, "green"),
    txt(1545, 122, "B", "green", 60),
    ...[663, 1017].map(
      (x, i) => dot(x, 122, 42, "orange") + txt(x, 122, i ? "D" : "E", "paper"),
    ),
    ...["10.4.8.12", "10.4.8.1", "10.4.9.1", "10.4.9.60"].map((ip, i) =>
      txt([135, 625, 1055, 1545][i], 217, ip, "ink", 42),
    ),
    at(
      step,
      txt(400, 36, "10.4.8.0/24", "blue", 44),
      txt(1280, 36, "10.4.9.0/24", "green", 44),
    ),
  );

const exchange = (
  y: number,
  from: number,
  to: number,
  message: string,
  colour: string,
) =>
  arrow(from, y, to, y, colour) +
  txt((from + to) / 2, y - 39, message, colour, 42);

export default [
  s(
    "Falta o endereço da trama",
    [
      bench(1),
      row("A usa E como router por omissão e quer enviar a B."),
      eq("IP de destino   10.4.9.60", 1),
      row("Para a primeira trama, falta o <b>MAC de E</b>.", 2),
    ],
    [
      "Começamos uma bancada nova, com duas redes barra vinte e quatro. Vou dar nomes curtos aos endereços Ethernet, os MAC. A e B são os computadores. E e D são as duas interfaces do mesmo router, a da esquerda e a da direita. Podes imaginar um switch em cada um dos fios. O computador A sabe o endereço IP de B. Chega para preencher a trama Ethernet?",
      "Olha para as máscaras. Os terceiros octetos são diferentes. O computador A consulta a sua tabela e encontra a rota por omissão através de dez, quatro, oito, um, que é a interface E. Dentro do datagrama continua escrito o endereço de B.",
      "A trama só tem de chegar a E. Para a montar, A precisa de descobrir o MAC associado ao IP de E. É essa a peça que falta.",
    ],
  ),
  q(
    "A quem pergunta A?",
    [
      row("A sabe o IP do router, 10.4.8.1. A tabela ARP está vazia."),
      fig(
        340,
        "A pergunta a toda a rede local. Apenas a interface com o IP procurado responde a A.",
        ...[180, 840, 1500].map(
          (x, i) =>
            txt(x, 35, ["A", "outro vizinho", "E"][i]) +
            line(x, 76, x, i === 1 ? 112 : 333, "muted", 3, true),
        ),
        at(
          1,
          exchange(187, 180, 1500, "Quem tem 10.4.8.1?", "blue"),
          dot(840, 187, 12, "blue"),
        ),
        at(2, exchange(312, 1500, 180, "10.4.8.1 está no MAC de E", "orange")),
      ),
      eq("Destino do pedido   ff:ff:ff:ff:ff:ff", 1),
      row("A guarda a associação entre o IP e o MAC de E.", 2),
    ],
    [
      "Em IPv4 usamos o protocolo de resolução de endereços, ARP, de Address Resolution Protocol. A primeira coisa que A faz é consultar uma pequena tabela temporária, a cache ARP. Está vazia. Se ainda não conhece o endereço Ethernet de E, que endereço de destino pode escrever na trama do pedido? E qual é o IP que vai procurar?",
      "O pedido vai em broadcast Ethernet. Seis pares de efes em hexadecimal representam quarenta e oito uns. Todos nesta rede local recebem a pergunta pelo dez, quatro, oito, um. O pedido já inclui o IP e o MAC de A.",
      "E reconhece o seu IP e responde diretamente a A. Durante algum tempo, A pode reutilizar a associação. Se A contactar outro destino através de E, a entrada ainda serve. E se o próximo salto de R for outro router? Sem o MAC desse vizinho, R pergunta pelo IP dele em difusão na rede de saída.",
    ],
  ),
  q(
    "Que endereços vê cada lado?",
    [
      bench(),
      row("A envia a B. Um switch de cada lado. R só reencaminha."),
      table(
        [
          [
            "Local da captura",
            "MAC de origem e destino",
            "IP de origem e destino",
          ],
          ["À esquerda", "A → E", "10.4.8.12 → 10.4.9.60"],
          ["À direita", "D → B", "10.4.8.12 → 10.4.9.60"],
        ],
        [0, 1, 2],
      ),
    ],
    [
      "Abre duas capturas no router, uma por interface, como no laboratório. Vamos seguir só o pacote de dados. Escreve dois pares de endereços para cada captura. Quem envia a trama e quem a recebe? Quem enviou o datagrama e a quem se destina? Pensa também se o switch aparece em algum destes campos.",
      "Na esquerda, a trama vai de A para E. O switch limita-se a passá-la para a porta certa. O datagrama vai de dez, quatro, oito, doze para dez, quatro, nove, sessenta.",
      "R retira a trama, consulta a tabela e vê B diretamente ligado. Se necessário, pergunta pelo MAC de B na direita. Cria outra trama, de D para B. Os dois endereços IP continuam iguais. O resto do cabeçalho IP pode mudar, como vamos ver.",
    ],
  ),
  q(
    "Quantos pedidos ARP?",
    [
      bench(),
      row(
        "Caches vazias. A envia a B, B responde logo. Cada alvo aprende o remetente do pedido ARP.",
      ),
      eq("A procura 10.4.8.1   ·   R procura 10.4.9.60", 1),
      row("Na volta, B → D e E → A sem novo pedido.", 2),
    ],
    [
      "Recomeçamos do zero. Nenhuma das quatro interfaces conhece os vizinhos. B usa D como router por omissão. Cada interface que recebe um pedido ARP para si guarda os dados de quem perguntou. As entradas duram até ao fim da troca. Quantos pedidos ARP precisas de ver se juntares as duas capturas, incluindo a viagem de volta?",
      "A pergunta por E. E aprende o MAC de A com o próprio pedido. Na outra rede, R usa D para perguntar por B. B fica logo a conhecer o MAC de D. Até aqui houve dois pedidos, cada um com a sua resposta.",
      "Para voltar, B já sabe entregar a D e E já sabe entregar a A. O que evita novas perguntas é a aprendizagem com o pedido. O simples facto de existir tráfego nos dois sentidos não duplica o número de pedidos.",
    ],
  ),
  escolha(
    "O que chega à porta 3?",
    "A, o router R e C usam as portas 1, 2 e 3 de um switch na mesma VLAN. A conhece o MAC de R e envia um pacote para outra rede via R. A tabela do switch está vazia. Que trama sai pela porta 3?",
    [
      "Um pedido ARP",
      "Nenhuma trama",
      "Dados com MAC de R",
      "Dados com MAC de C",
    ],
    "C",
    "A já sabe construir a trama. O switch ainda não sabe onde está R.",
    [
      "Imagina que observas o cabo ligado à porta três com uma captura que vê todas as tramas. Interessa apenas o primeiro envio de A. Ainda não houve nenhuma resposta do router. Escolhe o que verias nesse cabo.",
      "O pedido ARP é desnecessário porque o emissor já conhece o endereço físico do próximo salto. Ao receber a trama, o switch aprende A na porta um. A sua própria tabela ainda não associa R a nenhuma porta.",
      "Por isso sai uma cópia pela dois e outra pela três. A trama continua endereçada ao MAC de R. O switch não altera o destino de cada cópia. Normalmente a placa de C ignora esta trama, mas ela passou no cabo. A cache ARP e a tabela do switch podem estar em estados diferentes.",
    ],
  ),
  s(
    "Como é que A recebeu o IP?",
    [
      row("DHCP atribui uma configuração por um prazo."),
      fig(
        510,
        "No primeiro arranque o cliente procura servidores, recebe uma oferta, pede a configuração e obtém a confirmação.",
        txt(185, 32, "Cliente"),
        txt(1495, 32, "Servidor"),
        ...[185, 1495].map((x) => line(x, 73, x, 500, "muted", 4, true)),
        exchange(164, 185, 1495, "Discover   ·   Há algum servidor?", "blue"),
        at(
          1,
          exchange(
            270,
            1495,
            185,
            "Offer   ·   Posso dar-te 10.4.8.12",
            "green",
          ),
        ),
        at(
          2,
          exchange(376, 185, 1495, "Request   ·   Escolho esta oferta", "blue"),
          exchange(482, 1495, 185, "ACK   ·   Confirmado por 8 horas", "green"),
        ),
      ),
    ],
    [
      "Ao ligar o computador pela primeira vez, quem lhe deu sequer um endereço? O protocolo de configuração dinâmica de máquinas, DHCP, de Dynamic Host Configuration Protocol, permite pedir um emprestado. Lê o tempo de cima para baixo. Na rede local, o cliente envia um Discover de zero, zero, zero, zero para o broadcast limitado, quatro vezes duzentos e cinquenta e cinco. Ainda não sabe o seu IP nem onde está o servidor.",
      "Um servidor propõe um endereço numa mensagem Offer. Pode haver várias ofertas. Uma proposta, por si só, ainda não conclui a atribuição.",
      "O cliente anuncia a escolha num Request em broadcast. O servidor escolhido confirma com um ACK, de acknowledgement. As iniciais das quatro mensagens dão a mnemónica DORA. Além do endereço, pode indicar a máscara e o router por omissão. Neste exemplo o empréstimo dura oito horas. Para o manter, o cliente pede uma renovação antes de expirar.",
    ],
  ),
  s(
    "Ler uma captura por camadas",
    [
      row("Cada cabeçalho indica como ler o que vem a seguir."),
      fig(
        390,
        "O tipo Ethernet separa ARP de IPv4. Dentro de IPv4, o protocolo 1 identifica uma mensagem ICMP.",
        box(35, 128, 305, 124, "ink"),
        txt(187, 190, "Ethernet"),
        arrow(345, 164, 730, 70, "blue"),
        txt(495, 65, "0x0806", "blue"),
        box(750, 12, 300, 116),
        txt(900, 70, "ARP", "blue"),
        arrow(345, 220, 730, 307, "orange"),
        txt(495, 323, "0x0800", "orange"),
        box(750, 250, 300, 116, "orange"),
        txt(900, 308, "IPv4", "orange"),
        at(
          1,
          arrow(1060, 308, 1350, 308, "green"),
          txt(1205, 244, "protocolo 1", "green", 42),
          box(1365, 250, 280, 116, "green"),
          txt(1505, 308, "ICMP", "green"),
        ),
      ),
      row("ICMP transporta mensagens de controlo e de erro dentro de IP.", 1),
    ],
    [
      "Na captura vês bytes seguidos. Como é que o analisador sabe o que eles significam? Na trama Ethernet, o campo tipo dá a primeira pista. O prefixo zero xis indica hexadecimal. Zero oito zero seis identifica ARP. Zero oito zero zero identifica IPv4. Uma mensagem ARP pode mencionar endereços IP e mesmo assim ir diretamente dentro de Ethernet.",
      "Se encontraste IPv4, procura lá dentro o campo protocolo. O valor um identifica ICMP, de Internet Control Message Protocol. É assim que um computador ou um router pode enviar uma mensagem de controlo ou explicar um erro. A mensagem viaja dentro de um datagrama IP, que por sua vez viaja na trama. Vamos localizar estes campos.",
    ],
  ),
  q(
    "Quantos bytes são dados?",
    [
      row("IPv4. Cada linha do cabeçalho tem 32 bits."),
      fig(
        402,
        "Cabeçalho IPv4 de cinco linhas de quatro bytes. Comprimento total de 620 bytes.",
        ...(
          [
            [
              [4, "v. 4"],
              [4, "IHL 5"],
              [8, "serviço"],
              [16, "comprimento total 620"],
            ],
            [
              [16, "identificação"],
              [16, "controlo de fragmentação"],
            ],
            [
              [8, "TTL 64"],
              [8, "protocolo 1"],
              [16, "soma de verificação"],
            ],
            [[32, "IP de origem"]],
            [[32, "IP de destino"]],
          ] as const
        ).map((cells, i) => {
          let x = 40;
          return cells
            .map(([bits, label]) => {
              const w = bits * 50;
              const c =
                i === 0 && x !== 40 && x !== 440
                  ? "orange"
                  : i >= 3
                    ? "green"
                    : "blue";
              const part =
                box(x, 6 + 78 * i, w, 78, c) +
                txt(x + w / 2, 45 + 78 * i, label, c, 40);
              x += w;
              return part;
            })
            .join("");
        }),
      ),
      eq("5 × 4 = 20 bytes   ·   620 − 20 = 600 bytes", 1),
    ],
    [
      "A primeira caixa identifica a versão. A seguir tens IHL, de Internet Header Length, o tamanho do cabeçalho em palavras de trinta e dois bits. Cada palavra tem quatro bytes. O comprimento total está em bytes e inclui o cabeçalho. A linha seguinte ajuda a dividir o pacote. Depois vêm o limite de saltos, TTL, de Time To Live, o protocolo e uma soma que permite detetar erros no cabeçalho. Quantos bytes ficam para a mensagem ICMP?",
      "Cinco palavras de quatro bytes dão vinte bytes. Sobram seiscentos. Aqui tens o cabeçalho mínimo. Se houvesse opções e o IHL fosse seis, descontavas vinte e quatro. E cuidado, os seiscentos incluem o cabeçalho da própria mensagem ICMP. Dados para uma camada podem conter o cabeçalho da seguinte.",
    ],
  ),
  q(
    "Até onde chega um ping?",
    [
      row("A envia um pedido de eco ICMP com TTL inicial 2."),
      fig(
        320,
        "O primeiro router reencaminha com TTL 1. O segundo descarta e avisa A.",
        ...[120, 600, 1080, 1560].map(
          (x, i) =>
            dot(x, 120, 63, "ink") +
            txt(x, 120, ["A", "R1", "R2", "B"][i], "paper"),
        ),
        arrow(192, 120, 528, 120),
        txt(360, 58, "TTL 2"),
        line(1150, 120, 1490, 120, "muted", 4, true),
        at(
          1,
          arrow(672, 120, 1008, 120, "blue"),
          txt(840, 58, "TTL 1", "blue"),
          txt(1080, 28, "descarta", "red", 38),
        ),
        at(
          2,
          arrow(1080, 202, 1080, 276, "red"),
          arrow(1080, 276, 120, 276, "red"),
          txt(600, 226, "ICMP • tempo excedido", "red", 42),
        ),
      ),
      row("Com o TTL a zero, R2 descarta o pedido.", 1),
      row("O aviso é um novo datagrama, de R2 para A.", 2),
    ],
    [
      "Um ping para cento e vinte e sete, zero, zero, um testa a própria máquina. É o endereço de loopback e o pedido nem sai para o cabo. Agora A faz ping a B. E se as tabelas estiverem mal e o pacote andar às voltas? Para impedir que circule para sempre, o TTL funciona como um orçamento de saltos. Cada router retira uma unidade antes de reencaminhar. Onde acaba este pedido?",
      "R1 recebe dois, subtrai um e atualiza a soma de verificação do cabeçalho, porque o TTL mudou. R2 recebe um. A subtração dá zero. R2 descarta o pedido e B nunca o vê.",
      "Normalmente, R2 envia a A uma mensagem ICMP de tempo excedido. É outro datagrama, com o seu próprio TTL. Um ping sem resposta também pode significar que alguém filtrou a mensagem.",
    ],
  ),
  q(
    "Quantos routers no caminho?",
    [
      row("Traceroute com eco. Tempos de ida e volta desde A."),
      table([
        ["TTL enviado", "Quem respondeu", "Tempo", "Mensagem"],
        ["1", "R1", "4 ms", "Tempo excedido"],
        ["2", "R2", "11 ms", "Tempo excedido"],
        ["3", "B", "9 ms", "Resposta de eco"],
      ]),
      row("O último troço demorou 9 − 11 = −2 ms?", 1),
      row("São sondas diferentes, com filas e regressos próprios.", 2),
    ],
    [
      "Podemos provocar de propósito o que acabou de acontecer. O traceroute envia pacotes de teste, ou sondas, com limites sucessivamente maiores. Escolhi a variante que usa pedidos de eco. Com um salto ouvimos R1. Com dois ouvimos R2. Com três obtemos o eco de B. Nesta amostra, quantos routers encontrámos? E o que consegues dizer sobre a demora no último troço?",
      "Vemos dois routers antes do destino. Se subtrairmos os dois últimos tempos, o resultado dá menos dois milissegundos. Teremos medido uma ligação com atraso negativo?",
      "Claro que não. Cada tempo começa em A, inclui a volta e vem de uma sonda diferente. R2 pode ter demorado mais a responder. E um asterisco na saída significa que a resposta não chegou a tempo. O router pode continuar a reencaminhar tráfego.",
    ],
  ),
  q(
    "Porque é que a volta é direta?",
    [
      fig(
        357,
        "A, R1 e R2 estão na mesma rede Ethernet. Só R2 se liga diretamente à rede de B.",
        line(110, 200, 1120, 200, "muted", 8),
        txt(590, 319, "mesma rede Ethernet", "muted"),
        ...[160, 610, 1060].map(
          (x, i) =>
            line(x, 155, x, 200, "muted") +
            dot(x, 103, 54, "ink") +
            txt(x, 103, ["A", "R1", "R2"][i], "paper"),
        ),
        line(1114, 103, 1466, 103),
        dot(1520, 103, 54, "ink"),
        txt(1520, 103, "B", "paper"),
        at(
          1,
          arrow(222, 94, 544, 94, "blue"),
          arrow(675, 94, 995, 94, "blue"),
          arrow(1123, 66, 1455, 66, "blue"),
          arrow(1455, 143, 1123, 143, "green"),
          arrow(1060, 248, 160, 248, "green"),
        ),
      ),
      row("A usa R1 por omissão. R1 chega a B via R2."),
      row("Ida por R1 e R2. Regresso só por R2.", 1),
      row("ICMP Redirect pode sugerir a A que use R2.", 2),
    ],
    [
      "Vamos reproduzir um desvio do laboratório. A, R1 e R2 partilham a mesma rede Ethernet. R2 também está ligado à rede de B e é o router por omissão de B. A envia o primeiro pedido de eco a R1. Se capturares as tramas em A, que MAC vês como destino do pedido e como origem da resposta?",
      "A entrega a R1. R1 volta a usar a mesma interface para entregar a R2. Já no regresso, R2 vê A diretamente ligado. Portanto, A manda a R1 e recebe de R2. Uma conversa pode perfeitamente usar caminhos diferentes.",
      "Neste caso R1 pode enviar uma mensagem ICMP Redirect a A, recomendando R2 para chegar a B. Se A aceitar a indicação, o próximo pedido poupa um salto. Se a ignorar, mantém o desvio.",
    ],
  ),
  q(
    "O pacote cabe na saída?",
    [
      row(
        "IPv4 com 1500 bytes. A MTU limita o pacote IP inteiro, incluindo o cabeçalho IP.",
      ),
      fig(
        284,
        "O primeiro troço admite 1500 bytes, o segundo apenas 1400. Se o emissor proibir fragmentos, R avisa A.",
        ...[120, 840, 1560].map(
          (x, i) =>
            dot(x, 100, 58, "ink") + txt(x, 100, ["A", "R", "B"][i], "paper"),
        ),
        arrow(190, 100, 765, 100),
        txt(475, 45, "MTU 1500"),
        line(915, 100, 1490, 100, "muted", 5, true),
        txt(1205, 45, "MTU 1400"),
        at(
          "1-1",
          arrow(925, 100, 1150, 100, "blue"),
          arrow(1180, 100, 1480, 100, "blue"),
          txt(1205, 164, "fragmentos", "blue"),
        ),
        at(
          2,
          arrow(840, 180, 840, 247, "red"),
          arrow(840, 247, 120, 247, "red"),
          txt(470, 195, "ICMP • precisa de fragmentação", "red", 39),
        ),
      ),
      row("DF = 0 permite a R dividir os dados.", 1),
      row("DF = 1 proíbe a divisão. R descarta o pacote e avisa A.", 2),
    ],
    [
      "Cada ligação impõe uma unidade máxima de transmissão, a MTU, de Maximum Transmission Unit. É o tamanho máximo do datagrama IP que cabe numa trama. Contamos o cabeçalho IP e os dados. Deixamos de fora o cabeçalho e o fim da trama. O que faz R com estes mil e quinhentos bytes se a saída só admite mil e quatrocentos?",
      "Depende de um bit do cabeçalho, DF, de Don’t Fragment. A zero, permite a R dividir os dados em fragmentos, cada um com cabeçalho IP próprio. Só o destino os volta a juntar.",
      "A um, proíbe a divisão. R descarta o datagrama inteiro e normalmente envia a A uma mensagem ICMP a indicar que é preciso fragmentar e qual é a MTU da saída. Se reservar vinte bytes para o cabeçalho, A pode tentar de novo com mil trezentos e oitenta bytes de dados por pacote.",
    ],
  ),
  q(
    "Quantos dados leva cada parte?",
    [
      row(
        "3020 bytes, 20 de cabeçalho. MTU 1260 e DF = 0. Só o último fragmento pode ter dados não múltiplos de oito bytes.",
      ),
      eq("3020 − 20 = 3000 bytes de dados", 1),
      eq("1260 − 20 = 1240 = 155 × 8", 1),
      fig(
        215,
        "Os dados dividem-se em 1240, 1240 e 520 bytes. Cada parte recebe um cabeçalho de 20 bytes.",
        at(
          2,
          ...[1240, 1240, 520].map((n, i) => {
            const x = 35 + i * 649,
              w = n * 0.46;
            return (
              box(x, 10, 60, 98, "orange") +
              txt(x + 30, 59, "20", "orange", 38) +
              box(x + 60, 10, w, 98) +
              txt(x + 60 + w / 2, 59, String(n), "blue", 47) +
              txt(x + 30 + w / 2, 165, n + 20 + " bytes", "ink", 43)
            );
          }),
        ),
      ),
      eq("3000 − 2 × 1240 = 520 bytes", 2),
    ],
    [
      "Vamos usar cabeçalhos sem opções. Quero o comprimento total de cada fragmento, usando o menor número possível e enchendo primeiro os maiores. Há uma regra adicional. Todos os fragmentos menos o último têm de levar uma quantidade de dados múltipla de oito bytes. Daqui a pouco vais perceber porquê. Começa por fazer duas subtrações diferentes.",
      "Ao original tiramos um cabeçalho para descobrir a carga a distribuir. São três mil bytes. À MTU tiramos um cabeçalho para descobrir o espaço por fragmento. Mil duzentos e quarenta já é múltiplo de oito. Se sobrassem alguns bytes nessa divisão, arredondávamos para baixo.",
      "Enchemos dois fragmentos e sobram quinhentos e vinte bytes. Voltamos a pôr um cabeçalho em cada parte. Na ligação vemos mil duzentos e sessenta, mil duzentos e sessenta e quinhentos e quarenta bytes. Os dois cabeçalhos extra custaram quarenta bytes.",
    ],
  ),
  q(
    "Como voltam à ordem certa?",
    [
      row(
        "Dados por fragmento · 1 240, 1 240 e 520 bytes. ID 73. Calcula os offsets em unidades de 8 bytes e a marca MF.",
      ),
      table(
        [
          ["Dados", "Primeiro byte", "Offset", "MF"],
          ["1240 bytes", "0", "0", "1"],
          ["1240 bytes", "1240", "155", "1"],
          ["520 bytes", "2480", "310", "0"],
        ],
        [0, 1, 1, 2],
      ),
      eq("2480 ÷ 8 = 310", 2),
      row("MF igual a zero marca o fim, mesmo que chegue primeiro.", 2),
    ],
    [
      "Podem chegar trocados. O destinatário agrupa os fragmentos pela origem, destino, protocolo e identificação. Dentro desse grupo, o campo offset diz onde começam os dados, contando a partir de zero em unidades de oito bytes. A marca MF, de More Fragments, vale um se ainda houver dados depois desse pedaço. Preenche as três linhas. Onde entra o vinte do cabeçalho?",
      "Em lado nenhum. Contamos apenas os dados. A primeira parte começa em zero. A segunda começa depois de mil duzentos e quarenta bytes. Dividindo por oito, dá cento e cinquenta e cinco. Ambas têm mais dados a seguir.",
      "A terceira começa no byte dois mil quatrocentos e oitenta, logo o offset é trezentos e dez. MF a zero permite saber onde termina o conjunto. Se faltar uma peça, o destinatário espera até ao limite de tempo e depois descarta o conjunto incompleto.",
    ],
  ),
  q(
    "E se a MTU for 1001?",
    [
      row(
        "2025 bytes. Cabeçalho fixo de 20 bytes. DF = 0. Calcula os comprimentos, os offsets e MF.",
      ),
      eq("1001 − 20 = 981   →   122 × 8 = 976", 1),
      eq("2005 − 2 × 976 = 53 bytes", 1),
      table(
        [
          ["Total em bytes", "Offset", "MF"],
          ["996", "0", "1"],
          ["996", "122", "1"],
          ["73", "244", "0"],
        ],
        [2, 2, 2, 2],
      ),
    ],
    [
      "Experimenta sozinho com números menos simpáticos. Mantém o critério de encher cada fragmento ao máximo. O original tem dois mil e vinte e cinco bytes. A nova MTU vale mil e um. Quero três colunas, comprimento total em bytes, offset e MF. Em particular, pensa se precisas de acrescentar zeros no fim.",
      "Há novecentos e oitenta e um bytes livres por fragmento. Cabem cento e vinte e dois grupos completos de oito, novecentos e setenta e seis bytes. Os cinco que sobram ficam por usar. Dos dois mil e cinco bytes de dados restam cinquenta e três depois das duas primeiras partes.",
      "Somando vinte a cada carga obtemos novecentos e noventa e seis, novecentos e noventa e seis e setenta e três. Os offsets avançam de cento e vinte e dois em cento e vinte e dois. A última parte não precisa de enchimento, porque não há outro início para representar.",
    ],
  ),
  s(
    "O mesmo IP em duas casas",
    [
      row("Duas redes privadas distintas podem usar o mesmo IP, 10.4.8.12."),
      table([
        ["Bloco privado IPv4", "Até onde vai"],
        ["10.0.0.0/8", "10.255.255.255"],
        ["172.16.0.0/12", "172.31.255.255"],
        ["192.168.0.0/16", "192.168.255.255"],
      ]),
      row(
        "Na saída, o router pode trocar o IP privado de origem pelo seu IP público. É uma forma de NAT.",
        1,
      ),
    ],
    [
      "Dez, quatro, oito, doze pode ser o endereço do teu computador e também o do meu. Estes três blocos foram reservados para uso privado. Repara no do meio. Cento e setenta e dois, trinta e um ainda pertence ao bloco. Cento e setenta e dois, trinta e dois já fica de fora. A Internet pública não encaminha respostas para estes endereços privados. Como é que o teu pedido pode sair e ter resposta?",
      "Um router na fronteira pode traduzir endereços. Chama-se NAT, de Network Address Translation. Na saída, substitui a origem privada por uma pública. Na volta, desfaz a tradução no destino. Mas se uma casa tiver duas pessoas a consultar o mesmo servidor ao mesmo tempo, como as distingue?",
    ],
  ),
  s(
    "Dois clientes, um IP público",
    [
      row(
        "Uma <b>porta</b> é um número de transporte que ajuda a entregar os dados à aplicação certa.",
      ),
      row(
        "Escrevemos IP:porta. Ambos contactam 203.0.113.8:443 pelo mesmo protocolo.",
      ),
      table(
        [
          ["No interior", "Na Internet"],
          ["10.4.8.12:5100", "198.51.100.7:40001"],
          ["10.4.8.13:5100", "198.51.100.7:40002"],
        ],
        [1, 1, 2],
      ),
      row("PAT traduz também as portas.", 2),
    ],
    [
      "Dentro de cada computador pode haver várias aplicações à espera de dados. A camada de transporte dá-nos números chamados portas. Depois dos dois pontos escrevo a porta. Aqui os clientes escolheram a mesma porta de origem, cinco mil e cem, em máquinas diferentes. Ambos falam com a porta quatrocentos e quarenta e três do servidor. Vou usar endereços públicos de exemplo.",
      "O router cria uma entrada para o primeiro cliente. Do lado de fora, vê-se o IP público do router e a porta quarenta mil e um. Fica guardado o par original para quando chegar a resposta.",
      "Para o segundo escolhe quarenta mil e dois. Isto é PAT, de Port Address Translation, muitas vezes incluído no termo NAT. As portas permitem partilhar um endereço público. Vamos usá-las para reconstruir uma conversa.",
    ],
  ),
  q(
    "Para quem é a resposta?",
    [
      row(
        "O cliente .13 contacta 203.0.113.8:443. Que pares de IP e porta vê o servidor? E o router e o cliente na resposta?",
      ),
      table([
        ["Cliente", "Tradução no router"],
        ["10.4.8.12:5100", "198.51.100.7:40001"],
        ["10.4.8.13:5100", "198.51.100.7:40002"],
      ]),
      eq("198.51.100.7:40002 → 203.0.113.8:443", 1),
      eq("203.0.113.8:443 → 198.51.100.7:40002", 2),
      eq("203.0.113.8:443 → 10.4.8.13:5100", 3),
    ],
    [
      "Escreve a origem e o destino em três momentos. Primeiro, o pedido quando chega ao servidor. Depois, a resposta quando chega à interface pública do router. Finalmente, a resposta quando chega ao computador. Em cada linha, à esquerda da seta vai a origem. Na camada dois, L2, lês o MAC. Na três, L3, lês o endereço IP. A porta pertence à quatro, L4. Se te pedirem só o cabeçalho IP, omite as portas.",
      "O pedido sai com a origem pública e a porta quarenta mil e dois. A tradução de origem deixa o destino do pedido intacto.",
      "O servidor responde a quem viu. Trocam-se os lados da seta. O destino ainda é o endereço público do router.",
      "O router consulta a tabela pela tradução e recupera o segundo cliente, ponto treze, porta cinco mil e cem. A origem da resposta continua a ser o servidor.",
    ],
  ),
  q(
    "E se o servidor estiver cá dentro?",
    [
      row("Um cliente na Internet contacta 198.51.100.7:80."),
      row(
        "O router encaminha essa porta para 10.4.8.12:8080. Que destino tem o pedido de cada lado? E que origem tem a resposta?",
      ),
      table(
        [
          ["Onde capturas", "Destino do pedido", "Origem da resposta"],
          [
            "Na Internet",
            "198.51.100.7:80",
            '<span data-show="2">198.51.100.7:80</span>',
          ],
          [
            "Na rede privada",
            "10.4.8.12:8080",
            '<span data-show="2">10.4.8.12:8080</span>',
          ],
        ],
        [0, 1, 1],
      ),
      row("Na Internet, o cliente só vê o par público.", 2),
    ],
    [
      "Até aqui o primeiro pacote saía de casa. Agora vem de fora. Para o router saber a quem o entregar, configurámos uma regra fixa de encaminhamento de portas, ou port forwarding. Desenha a fronteira e escreve o par de endereço e porta do servidor de cada lado.",
      "O pedido chega ao endereço público na porta oitenta. Ao entrar na rede privada, o destino passa a ser ponto doze, porta oito mil e oitenta. Nesta regra, o IP e a porta de origem do cliente ficam iguais.",
      "Lê a tabela de baixo para cima. O servidor responde da porta oito mil e oitenta. Na saída, o router troca a origem pelo par público. Na primeira trama Ethernet do lado público, o MAC de origem é o da interface de saída do router.",
    ],
  ),
  q(
    "O pedido sai e nada volta",
    [
      fig(
        265,
        "Um servidor de laboratório usa um router a montante sem rota para a rede interna.",
        ...[135, 605, 1075, 1545].map(
          (x, i) =>
            dot(x, 120, 62, "ink") +
            txt(x, 120, ["A", "R1", "R2", "S"][i], "paper"),
        ),
        ...[135, 605, 1075].map((x) =>
          arrow(x + 80, 120, x + 390, 120, "blue"),
        ),
        txt(365, 48, "10.4.8.0/24", "blue", 43),
        txt(840, 48, "rede de trânsito", "blue", 43),
        at(
          1,
          arrow(1465, 231, 1080, 231, "red"),
          txt(745, 231, "R2 não tem rota", "red"),
        ),
      ),
      row(
        "A usa 10.4.8.12. R1 não faz NAT. S responde via R2, que só conhece as redes diretamente ligadas. Que rota falta?",
      ),
      row("S vê 10.4.8.12. A resposta fica em R2.", 1),
      row("Em R2, acrescenta uma rota para 10.4.8.0/24 via R1.", 2),
    ],
    [
      "Num laboratório isolado, A tem o endereço dez, quatro, oito, doze. R1 e R2 conseguem encaminhar o pedido até ao servidor S. A captura em S confirma a chegada. Entretanto desligámos o NAT em R1. Que origem aparece em S? Onde se perde a resposta? Consegues corrigir a experiência mantendo a tradução desligada?",
      "O pedido conservou a origem privada de A. S envia a resposta a R2. Este só conhece a ligação a S e a rede entre os routers. Nenhuma delas contém dez, quatro, oito, doze. O problema está no caminho de volta.",
      "Podes acrescentar em R2 uma rota para a rede de A, usando como gateway o endereço de R1 na ligação entre os routers. Em alternativa, a tradução em R1 faria S responder a um endereço que R2 já alcança.",
    ],
  ),
  pausa(
    "O fragmento que falta",
    [
      row(
        "IPv4 · perdeu-se exatamente um fragmento. Todos têm cabeçalho de 20 B, o mesmo ID e não há sobreposição. Quais eram o comprimento total, o offset e MF do fragmento perdido?",
      ),
      table([
        ["Ordem de chegada", "Total em bytes", "Offset", "MF"],
        ["1.º", "220", "200", "0"],
        ["2.º", "820", "0", "1"],
      ]),
      row("Recebemos os bytes 0 a 799 e 1 600 a 1 799.", 1),
      row("Faltam 800 B de dados, a partir do byte 800.", 2),
      eq("Total = 820 B · offset = 100 · MF = 1", 3),
    ],
    [
      "Antes de passarmos ao IPv6, volta à fragmentação. Os fragmentos chegaram por esta ordem. Tens a garantia de que se perdeu um único fragmento e de que os dados cobriam o datagrama original sem repetições. Desenha uma régua de bytes antes de tentares preencher a linha em falta.",
      "O que chegou em segundo tem offset zero e oitocentos bytes de dados. Ocupa do zero ao setecentos e noventa e nove. O outro começa em duzentos vezes oito e leva duzentos bytes. É o último do datagrama porque tem MF a zero.",
      "Entre os dois ficam por preencher os bytes oitocentos a mil quinhentos e noventa e nove. A contagem dá oitocentos. A posição inicial também é oitocentos, mas os dois números têm papéis diferentes.",
      "Ao comprimento junto vinte bytes de cabeçalho. A posição inicial divido por oito. E como há dados depois deste pedaço, MF vale um. A ordem de chegada não entrou em nenhuma conta.",
    ],
  ),
  q(
    "Como se abrevia este IPv6?",
    [
      row(
        "IPv6 usa 128 bits, em oito grupos de 16 bits. Cada grupo tem até quatro algarismos hexadecimais.",
      ),
      eq("2001:0db8:0042:0000:0000:0000:0000:000a"),
      eq("2001:db8:42:0:0:0:0:a", 1),
      eq("2001:db8:42::a", 2),
      row("Com /64, o prefixo é <b>2001:db8:42::/64</b>.", 3),
    ],
    [
      "Uma das razões para criar a versão seis do IP foi o limite de endereços da versão quatro. Agora são cento e vinte e oito bits. Cada algarismo hexadecimal representa quatro bits. Por isso, quatro algarismos chegam para cada grupo de dezasseis. Tenta abreviar este endereço. Podes retirar zeros à esquerda em cada grupo e substituir uma sequência de grupos nulos por dois pontos seguidos. Que prefixo obténs com uma barra sessenta e quatro?",
      "Começamos dentro de cada grupo. Zero zero quatro dois fica quatro dois. Um grupo todo a zeros fica por enquanto com um zero.",
      "Há quatro grupos nulos consecutivos. Comprimimos essa sequência uma única vez. Se a usássemos duas vezes, não saberíamos quantos grupos faltavam em cada sítio.",
      "Sessenta e quatro bits correspondem aos primeiros quatro grupos. O quarto vale zero. Para obter a rede, pomos a zero também os últimos quatro. Se todos os bits forem zero menos o último, tens o loopback do IPv6, a própria máquina.",
    ],
  ),
  s(
    "O que muda no caminho?",
    [
      table(
        [
          ["Campo ou operação", "IPv4", "IPv6"],
          ["Cabeçalho base", "20 a 60 bytes", "40 bytes"],
          ["Comprimento", "Total", "Após a base"],
          ["Limite de saltos", "TTL", "Hop Limit"],
          ["Fragmentação", "Origem ou router", "Só a origem"],
        ],
        [0, 0, 0, 1, 1],
      ),
      row(
        "IPv6 · <i>Next Header</i> indica a extensão ou o protocolo seguinte.",
        1,
      ),
      eq("1200 bytes após a base → 1240 no total", 2),
    ],
    [
      "A versão seis tem endereços maiores, mas o cabeçalho base tem tamanho fixo. Outra diferença muda as contas logo à partida. Em IPv4 o comprimento total já inclui o cabeçalho. Em IPv6 o campo Payload Length mede o que vem depois dos quarenta bytes iniciais.",
      "Em IPv6 passas a encontrar o limite de saltos no campo Hop Limit. Desaparece a soma de verificação do cabeçalho IP. O campo Next Header indica o protocolo seguinte ou um cabeçalho de extensão. Se for preciso fragmentar, só a origem pode fazê-lo, usando uma extensão. Um router que encontre uma MTU insuficiente descarta o pacote e avisa a origem por ICMPv6, a versão de ICMP para IPv6.",
      "Se leres mil e duzentos no comprimento, o pacote mede mil duzentos e quarenta bytes. Qualquer extensão já está incluída nos mil e duzentos.",
    ],
  ),
  q(
    "Quem responde pelo vizinho?",
    [
      row("A conhece o IPv6 do vizinho. Como descobre o MAC?"),
      fig(
        305,
        "O pedido de descoberta vai ao grupo associado ao endereço do vizinho. O vizinho anuncia o seu MAC.",
        txt(175, 35, "A"),
        txt(1505, 35, "Vizinho"),
        ...[175, 1505].map((x) => line(x, 77, x, 300, "muted", 4, true)),
        at(
          1,
          exchange(
            163,
            175,
            1505,
            "Neighbor Solicitation   ·   pedido ao grupo",
            "blue",
          ),
          exchange(
            283,
            1505,
            175,
            "Neighbor Advertisement   ·   resposta a A",
            "green",
          ),
        ),
      ),
      row("IPv4 usa ARP. IPv6 usa ND através de ICMPv6.", 1),
      row("O router também pode anunciar o prefixo da rede.", 2),
    ],
    [
      "Última experiência. Voltamos ao primeiro problema do capítulo, agora numa rede IPv6. Já escolhemos o próximo salto e sabemos o endereço IPv6 desse vizinho. Ainda precisamos de preencher o destino Ethernet. Se procurares pedidos ARP na captura, vais encontrar algum para resolver este endereço?",
      "Em IPv6 usa-se Neighbor Discovery, ou ND. O pedido é uma mensagem ICMPv6 chamada Neighbor Solicitation. Vai em multicast, isto é, para um grupo associado ao endereço procurado. IPv6 não tem broadcast. O vizinho responde com um Neighbor Advertisement e A aprende o MAC.",
      "Numa mensagem Router Advertisement, o router pode anunciar um prefixo e permitir que A forme o seu próprio endereço. É a autoconfiguração sem estado, ou SLAAC. Mudou o protocolo, mas mantém-se a pergunta essencial para construir a trama. Quem é o meu próximo vizinho?",
    ],
  ),
];
