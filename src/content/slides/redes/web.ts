import {
  opcoes,
  escolha,
  pausa,
  s,
  q,
  row,
  eq,
  fig,
  box,
  txt,
  line,
  arrow,
  at,
  table,
  dot,
} from "./kit";

// Each turn is a round trip, not a TCP segment. Durations are schematic.
const turn = (step: number, y: number, answer: string, request: string) =>
  at(
    step,
    arrow(245, y + 20, 1435, y + 62, "blue", 5),
    txt(840, y, request, "blue", 42),
    arrow(1435, y + 109, 245, y + 151, "green", 5),
    txt(840, y + 178, answer, "green", 42),
  );
const pair = (h: number, ...events: string[]) =>
  fig(
    h,
    "O cliente envia o pedido e o servidor devolve a resposta. O tempo avança para baixo.",
    txt(245, 34, "Cliente"),
    txt(1435, 34, "Servidor"),
    line(245, 78, 245, h - 8, "muted", 4),
    line(1435, 78, 1435, h - 8, "muted", 4),
    ...events,
  );

const timeline = (y: number, title: string, labels: string[]) =>
  txt(0, y, title, "ink", 42, "start") +
  labels
    .map((label, i) => {
      const c =
        label === "TCP" ? "orange" : label === "HTML" ? "blue" : "green";
      return (
        box(385 + i * 142, y - 43, 136, 86, c) +
        txt(453 + i * 142, y, label, c, 37)
      );
    })
    .join("");

export default [
  s(
    "A Inês abre o álbum",
    [
      row("Para ver a fotografia, a Inês segue uma ligação na conversa."),
      fig(
        350,
        "Endereço do recurso dividido em esquema, nome do servidor e caminho.",
        ...[
          ["http://", 250, "protocolo"],
          ["album.exemplo.pt", 759, "nome do servidor"],
          ["/fotos/7", 1360, "caminho"],
        ].map(([value, x, label], i) => {
          const pos = Number(x);
          const c = ["orange", "blue", "green"][i];
          return (
            txt(pos, 85, String(value), c, 70) +
            at(
              1,
              line(pos, 154, pos, 221, c),
              txt(pos, 282, String(label), c, 46),
            )
          );
        }),
      ),
      row("O navegador pede. O servidor responde.", 1),
      eq("Que endereço IP corresponde ao nome?", 2),
    ],
    [
      "Voltamos à fotografia do início. Desta vez está guardada num servidor e a Inês recebeu uma ligação para o álbum. Vamos seguir o que acontece quando carrega nela. Os nomes e os endereços deste exemplo são ilustrativos. Uso HTTP simples para conseguirmos ler as mensagens e contar os tempos.",
      "Lê o endereço, também chamado URL, por partes. À esquerda vem o esquema. Aqui indica HTTP, o protocolo que permite pedir recursos na Web. Por omissão, usamos a porta oitenta. No meio vem o nome da máquina que fornece o serviço. No fim vem o caminho do recurso nessa máquina. O navegador da Inês desempenha o papel de cliente porque inicia o pedido. O servidor espera por pedidos.",
      "Já sabes montar um pacote IP. Em que campo escrevias a palavra álbum? Em nenhum dos endereços. Precisamos de descobrir um endereço IP a partir do nome, antes de podermos abrir a ligação ao servidor.",
    ],
  ),
  s(
    "Quem sabe o endereço?",
    [
      row("DNS · Domain Name System · sistema de nomes de domínio"),
      fig(
        415,
        "O terminal pede ao resolvedor local o endereço de um nome.",
        dot(184, 210, 34, "ink"),
        txt(184, 83, "Inês"),
        dot(1480, 210, 34, "ink"),
        txt(1480, 83, "Resolvedor"),
        arrow(244, 170, 1410, 170, "blue", 7),
        txt(826, 104, "Qual é o IPv4 de album.exemplo.pt?", "blue"),
        at(
          1,
          arrow(1410, 253, 244, 253, "green", 7),
          txt(826, 320, "192.0.2.40", "green", 62),
        ),
      ),
      row("O resolvedor procura em nome do cliente.", 1),
      row("A consulta DNS é uma mensagem de aplicação.", 2),
    ],
    [
      "Podíamos guardar no computador uma tabela de todos os nomes do mundo. Quem a manteria atualizada? O DNS distribui essa tarefa por muitos servidores. O computador da Inês já conhece o endereço de um serviço de resolução, por exemplo através da configuração recebida por DHCP. É a esse resolvedor que envia a primeira pergunta.",
      "A Inês faz uma consulta recursiva. Pede ao resolvedor local que trate da pesquisa por ela. O resolvedor funciona como intermediário, ou proxy. Pode até estar longe fisicamente. A resposta pode trazer vários endereços ou indicar um erro. Aqui veio um único endereço IPv4.",
      "Há um pormenor bonito aqui. Usamos a rede para descobrir como usar a rede. O DNS é da camada de aplicação. Para uma consulta clássica pequena é habitual usar UDP para a porta cinquenta e três do servidor. Também pode usar TCP, por exemplo para voltar a pedir uma resposta que veio truncada.",
    ],
  ),
  s(
    "Lê o nome da direita para a esquerda",
    [
      row("O resolvedor começa sem cópias guardadas."),
      fig(
        496,
        "A raiz indica os servidores de pt, estes indicam os de exemplo.pt e o servidor com autoridade fornece o endereço.",
        line(218, 59, 218, 429, "muted", 4),
        txt(218, 27, "Resolvedor", "ink", 43),
        ...["Raiz", "pt", "exemplo.pt"].map((n, i) => {
          const y = 95 + i * 156;
          return at(
            i,
            arrow(218, y, 1280, y, "blue", 5),
            arrow(1280, y + 54, 218, y + 54, "green", 5),
            txt(1472, y + 22, n, "ink", 42),
            txt(
              747,
              y + 20,
              [
                "Consulta os de pt",
                "Consulta os de exemplo.pt",
                "O endereço é 192.0.2.40",
              ][i],
              "green",
              40,
            ),
          );
        }),
      ),
      row("Cada seta azul é uma consulta. A verde vem a resposta.", 2),
    ],
    [
      "Agora acompanhamos o resolvedor. É ele que faz as perguntas a azul. Começa por um servidor da raiz. A raiz conhece as delegações do primeiro nível. Ao procurar album ponto exemplo ponto pt, interessa-nos o ramo pt. A raiz indica quem sabe tratar desse ramo.",
      "O resolvedor pergunta a um desses servidores de topo. Vais ver a sigla TLD, de top-level domain. O servidor de pt indica os servidores responsáveis pela zona exemplo ponto pt. Uma zona é a parte da árvore cujos registos são geridos em conjunto.",
      "Um servidor com autoridade sobre a zona tem o registo procurado e dá o endereço. O resolvedor seguiu indicações sucessivas. Isto é uma pesquisa iterativa. Do ponto de vista da Inês houve uma única pergunta recursiva ao resolvedor. As duas formas de perguntar coexistem na mesma resolução.",
    ],
  ),
  q(
    "A raiz responde com o IP?",
    [
      row(
        "Queremos o IPv4 de loja.exemplo.pt. Não há dados guardados no resolvedor.",
      ),
      opcoes(
        [
          "A raiz procura a loja por nós.",
          "A raiz indica servidores de pt.",
          "A raiz devolve a página da loja.",
        ],
        "B",
        1,
      ),
      row("Quem faz a consulta seguinte é o resolvedor.", 2),
    ],
    [
      "Faz uma pausa e escolhe. Repara que estou a perguntar pela resposta de um equipamento muito específico. Se leres apenas «queremos o IPv4», corres o risco de escolher o resultado de todo o processo em vez do resultado deste passo.",
      "É a B. A raiz conhece os servidores do domínio de topo pt. Pode incluir endereços desses servidores para tornar possível o próximo contacto. Isso é diferente de nos dar o endereço da loja. Também não é a raiz que nos vai servir uma página Web.",
      "O resolvedor segue a indicação. Se a pergunta fosse quem recebe habitualmente o pedido recursivo do computador da Inês, responderíamos o resolvedor configurado no computador. Desenha os intervenientes antes de te prenderes às letras das alternativas.",
    ],
  ),
  s(
    "A resposta depende do tipo",
    [
      table(
        [
          ["Tipo", "Nome consultado", "Valor no exemplo"],
          ["A", "album.exemplo.pt", "192.0.2.40"],
          ["AAAA", "album.exemplo.pt", "2001:db8::40"],
          ["CNAME", "www.exemplo.pt", "album.exemplo.pt"],
          ["NS", "exemplo.pt", "ns1.exemplo.pt"],
          ["MX", "exemplo.pt", "10 mail.exemplo.pt"],
        ],
        [0, 0, 1, 2, 3, 4],
      ),
      row("Uma consulta inclui o nome e o tipo de registo."),
      row("MX indica o destino do correio. Ainda falta resolver esse nome.", 4),
    ],
    [
      "Encontras frequentemente a abreviatura RR em DNS. Aqui quer dizer registo de recurso, resource record. Já não estamos nas confirmações da camada de ligação. Para o mesmo nome podemos guardar informação de vários tipos. O tipo A dá um endereço IPv4.",
      "Quatro letras A identificam o registo com um endereço IPv6. Um servidor pode estar acessível pelas duas versões.",
      "O tipo CNAME associa um nome alternativo ao nome canónico. Neste exemplo, para obter o IPv4 de www seguimos a indicação para album e procuramos o registo A. A resposta pode já trazer ambos.",
      "NS identifica um servidor de nomes para o domínio. É o tipo de registo que aparece nas delegações.",
      "MX indica um servidor que recebe correio para esse domínio. O dez exprime preferência. Entre alternativas, tenta-se primeiro a de menor número. Repara que o valor contém um nome. Ainda precisamos de chegar ao endereço desse servidor.",
    ],
  ),
  q(
    "Ainda é preciso perguntar?",
    [
      row("Às 10 h 00 o resolvedor recebe um registo com TTL de 300 s."),
      fig(
        308,
        "Uma cópia é válida por cinco minutos após ser recebida.",
        line(1115, 157, 1540, 157, "muted", 4),
        box(115, 112, 1000, 90, "blue"),
        txt(615, 156, "300 s", "blue"),
        ...[0, 4, 5, 6].map((n, i) =>
          at(
            [0, 1, 1, 2][i],
            dot(115 + n * 200, 157, 14, "ink"),
            txt(115 + n * 200, i % 2 ? 54 : 253, `10:0${n}`, "ink", 43),
          ),
        ),
      ),
      row("O que acontece às 10 h 04 e às 10 h 06?"),
      eq("10 h 04 · restam 60 s", 1),
      row("10 h 06 · a cópia expirou. É preciso atualizá-la.", 2),
    ],
    [
      "Uma cache é uma memória de respostas que podemos voltar a usar durante algum tempo. O TTL de um registo DNS exprime esse tempo em segundos. É uma utilização diferente da sigla que vimos no cabeçalho IP. Supõe que ninguém atualiza a cópia antes de esta expirar. Em qual destes dois pedidos evitamos consultar de novo o servidor com autoridade?",
      "Trezentos segundos são cinco minutos. Às dez e quatro passaram duzentos e quarenta segundos, sobram sessenta. O resolvedor pode usar a cópia. Lê-la não reinicia o prazo.",
      "Às dez e seis o prazo já passou. No modelo do exercício repetimos a consulta para obter informação atual. Isso não obriga a começar na raiz. As indicações intermédias podem continuar na cache com os seus próprios prazos.",
    ],
  ),
  s(
    "Uma página, vários pedidos",
    [
      row("HTML é o documento que descreve a página."),
      fig(
        425,
        "Um documento HTML contém referências para três outros objetos.",
        box(616, 17, 448, 118, "blue"),
        txt(840, 75, "/album.html", "blue", 54),
        ...["/foto.jpg", "/estilo.css", "/icone.png"].map((name, i) =>
          at(
            1,
            arrow(840, 142, 300 + 540 * i, 277, "muted"),
            box(88 + i * 540, 284, 424, 110, "green"),
            txt(300 + i * 540, 339, name),
          ),
        ),
      ),
      eq("1 documento + 3 referências = 4 objetos", 1),
      row("Sem cache. Todos os objetos estão no mesmo servidor.", 2),
    ],
    [
      "Já temos o IP. Antes de contar mensagens HTTP, precisamos de saber o que a página contém. O primeiro objeto é um documento HTML. É texto que descreve a estrutura e pode incluir referências para outros ficheiros.",
      "Olha para as três setas. O documento manda buscar uma fotografia, uma folha de estilos que diz como apresentar o conteúdo e um ícone. Neste exemplo precisamos de quatro objetos. A página pode parecer uma coisa só e causar quatro pedidos diferentes.",
      "Nos próximos problemas vou fixar as hipóteses. Tudo vem do mesmo servidor, não há cópias válidas guardadas e o navegador só descobre as três referências depois de receber o documento. Isto cria uma dependência. Mesmo que depois consiga pedir três coisas de uma vez, primeiro tem de saber quais são.",
    ],
  ),
  s(
    "Ler HTTP no fio",
    [
      table(
        [
          ["Cliente → servidor", "Servidor → cliente"],
          [
            "<code>GET /foto.jpg HTTP/1.1</code>",
            "<code>HTTP/1.1 200 OK</code>",
          ],
          [
            "<code>Host: album.exemplo.pt</code>",
            "<code>Content-Type: image/jpeg</code>",
          ],
          ["", "<code>Content-Length: 12000</code>"],
          ["linha vazia", "linha vazia"],
          ["", "12 000 bytes da fotografia"],
        ],
        [0, 0, 1, 1, 2, 2],
      ),
      row("GET pede uma representação do recurso."),
      row("Os cabeçalhos descrevem o corpo que se segue.", 2),
    ],
    [
      "Lê a coluna esquerda primeiro. É uma mensagem HTTP versão um ponto um. GET é o método, a ação pedida. A seguir vem o caminho e depois a versão. À direita está a resposta. O duzentos quer dizer que o pedido foi satisfeito. É o início de uma nova mensagem.",
      "A linha Host indica o nome do servidor que queremos contactar. Vários nomes podem partilhar o mesmo endereço IP. À direita o tipo indica uma imagem JPEG e o comprimento diz que o corpo tem doze mil bytes.",
      "Uma linha vazia separa os cabeçalhos do corpo. Aqui o pedido termina nessa linha. Com o método POST, por exemplo, podíamos enviar os dados de um formulário no corpo do pedido. A resposta ao nosso GET ainda tem a imagem. Mesmo com um protocolo cujos cabeçalhos conseguimos ler, o conteúdo pode ser binário. E o TCP pode entregar tudo em vários segmentos. Não contes mensagens HTTP contando linhas de uma captura TCP.",
    ],
  ),
  q(
    "O servidor respondeu?",
    [
      row("Recebeste <b>HTTP/1.1 404 Not Found</b>. Falhou o DNS?"),
      eq("O pedido chegou a um servidor HTTP.", 1),
      table(
        [
          ["Código", "Leitura"],
          ["200", "Pedido satisfeito"],
          ["301", "Mudou de vez. Ver o campo Location."],
          ["400", "Pedido inválido"],
          ["404", "Recurso não encontrado"],
        ],
        [2, 2, 2, 2, 2],
      ),
    ],
    [
      "O navegador escreve que a fotografia não foi encontrada. Um colega diz que o DNS deixou de funcionar. Tens aqui a primeira linha da resposta recebida pela ligação. Concordas com o diagnóstico dele?",
      "Se recebeste esta linha de um servidor HTTP, houve uma conversa HTTP. Um nome que não se conseguiu resolver nem sequer te daria, por si só, uma linha HTTP com quatrocentos e quatro. O recurso pode ter sido apagado ou o caminho pode estar errado.",
      "Compara com um pedido mal construído, que pode dar quatrocentos. Se o servidor disser trezentos e um, indica uma mudança permanente e normalmente dá outro endereço no campo Location. Seguir esse endereço pode obrigar a um novo pedido. O código de resposta faz parte do raciocínio sobre o tempo da página.",
    ],
  ),
  escolha(
    "O nome ainda vale?",
    "Às 10h00 ficam em cache o CNAME de www para fotos (300 s) e o registo A de fotos (120 s). Às 10h03 chega o primeiro pedido de IPv4 para www. Que registos é preciso voltar a obter?",
    [
      "Só o CNAME de www",
      "Os dois registos",
      "Só o A de fotos",
      "Nenhum dos dois",
    ],
    "C",
    "Passaram 180 s. Ao CNAME ainda restam 120 s.",
    [
      "Usamos dois nomes abreviados. Um é um nome alternativo para o outro. Os dois registos chegaram no mesmo instante e as cópias permanecem guardadas enquanto forem válidas. A pergunta é sobre a informação que falta ao resolvedor para dar uma resposta atual.",
      "O primeiro registo ainda liga o nome www ao nome fotos. O segundo dava o endereço IPv4 de fotos, mas o seu prazo terminou um minuto antes da consulta.",
      "Basta voltar a obter o endereço de fotos. Dar a resposta sem consultar ninguém usaria um endereço expirado. Voltar a pedir os dois registos desperdiçaria a informação válida que ainda temos. Cada prazo pertence ao seu registo.",
    ],
  ),
  s(
    "Antes de contar os RTT",
    [
      pair(
        564,
        turn(0, 115, "SYN + ACK", "SYN"),
        turn(1, 348, "início da resposta", "ACK + pedido HTTP"),
      ),
      eq("1 RTT para abrir + 1 RTT para pedir", 1),
      row("Falta o tempo de transmitir o objeto.", 2),
    ],
    [
      "Já temos o endereço. Não há ligação TCP aberta. Admitimos pedidos pequenos, processamento desprezável e tempos de ida e volta iguais. Estamos a contar o caso clássico de HTTP sobre TCP sem cifragem. Do envio do SYN à receção do SYN com ACK passa aproximadamente um RTT. E a terceira mensagem da abertura?",
      "Na nossa aproximação a confirmação final segue com o pedido, ou imediatamente antes. A partir daqui esperamos outro RTT até começar a chegar a resposta. Não acrescentes um terceiro RTT pela confirmação final. Não houve uma espera adicional pela resposta a essa confirmação.",
      "Estes dois tempos levam-nos ao início da resposta. Ainda temos de contar quanto tempo leva a transmitir o conteúdo. Se separam no enunciado o tempo de transmissão dos objetos, mantém-no à parte. E se pedirem apenas o número de RTT adicionais, a resposta para um objeto neste modelo é dois.",
    ],
  ),
  q(
    "Quatro objetos, quatro ligações",
    [
      row(
        "HTML e três imagens. HTTP não persistente, em série. Quantos RTT, sem contar a transmissão?",
      ),
      fig(
        235,
        "Cada objeto requer abertura TCP e um pedido.",
        at(
          1,
          timeline(67, "Em série", [
            "TCP",
            "HTML",
            "TCP",
            "1",
            "TCP",
            "2",
            "TCP",
            "3",
          ]),
        ),
        at(
          1,
          ...Array.from({ length: 9 }, (_, i) =>
            txt(385 + i * 142, 173, String(i), "muted", 40),
          ),
          txt(1587, 174, "RTT", "muted", 37),
        ),
      ),
      eq("4 × 2 RTT = 8 RTT", 1),
      row("RTT de 40 ms. A transmissão dos objetos soma 90 ms.", 2),
      eq("8 × 40 + 90 = 410 ms", 3),
    ],
    [
      "Ligação não persistente significa aqui que se abre uma ligação TCP por objeto. Em série quer dizer que acabamos um antes de começar o seguinte. Ignora a resolução do nome, que já foi feita. Conta as esperas até termos os quatro objetos. Vou retirar das barras o tempo que os dados ocupam para o somarmos depois.",
      "Lê os pares. Laranja abre TCP, a seguir vem o pedido do objeto e a espera pela resposta. Quatro vezes dois dá oito RTT. Se chegaste a seis, provavelmente só contaste as três imagens. O documento também foi pedido.",
      "Agora já te dou valores. Um RTT vale quarenta milissegundos. Os noventa milissegundos são o tempo de transmissão de todos os objetos juntos. O que multiplicas por oito?",
      "Só os quarenta. São trezentos e vinte de espera, mais noventa para os dados, quatrocentos e dez milissegundos no total. Confirma que só somaste os noventa uma vez.",
    ],
  ),
  s(
    "Reutilizar a ligação",
    [
      row("HTTP/1.1 persistente · a ligação continua aberta."),
      fig(
        480,
        "Tempo em RTT para quatro objetos nas três estratégias, sem contar a transmissão.",
        timeline(65, "Uma por objeto", [
          "TCP",
          "HTML",
          "TCP",
          "1",
          "TCP",
          "2",
          "TCP",
          "3",
        ]),
        at(1, timeline(211, "Reutilização", ["TCP", "HTML", "1", "2", "3"])),
        at(2, timeline(357, "Pipelining", ["TCP", "HTML", "1–3"])),
        ...Array.from({ length: 9 }, (_, i) =>
          txt(385 + i * 142, 449, String(i), "muted", 40),
        ),
        txt(1587, 449, "RTT", "muted", 37),
      ),
      eq("8 RTT → 5 RTT → 3 RTT", 2),
    ],
    [
      "Usamos a mesma página e as mesmas hipóteses. Cada retângulo é um RTT de espera. Pensa no que podes apagar da primeira linha se o servidor deixar a ligação aberta depois de devolver o documento.",
      "Desaparecem três aberturas TCP. Se esperarmos pela resposta de cada pedido antes de fazer o seguinte, ficam uma abertura e quatro pedidos, cinco RTT. Isto é persistência sem pipelining.",
      "Com pipelining, assim que descobrimos as imagens enviamos os três pedidos seguidos, sem esperar por cada resposta. O servidor HTTP um ponto um devolve as respostas por ordem. Ficamos com três rondas. A primeira abre, a segunda obtém o documento, a terceira cobre os pedidos das imagens. A transmissão dos dados continua a custar tempo. Isto é o modelo dos exercícios, há outras formas de transportar HTTP.",
    ],
  ),
  q(
    "Quanto demoram as cinco imagens?",
    [
      row(
        "HTML e cinco imagens. RTT de 30 ms. IP conhecido, sem cache de objetos nem ligação aberta.",
      ),
      row("HTTP/1.1 persistente com pipelining. Transmissão total de 80 ms."),
      eq("Abertura + HTML + lote = 3 RTT", 1),
      eq("3 × 30 + 80 = 170 ms", 2),
      row("Sem pipelining, em série, seriam 7 RTT e 290 ms.", 3),
    ],
    [
      "Agora és tu. A pergunta pede o tempo total. O nome já foi resolvido, só há um servidor e as imagens só são conhecidas depois do documento. Faz um risco vertical por cada instante em que o cliente tem de esperar por uma resposta antes de poder decidir o passo seguinte.",
      "Primeiro a abertura. Depois o documento. Depois o lote inteiro das cinco imagens. São três RTT. Cinco imagens não obrigam a cinco esperas sucessivas porque o enunciado permite enviar os cinco pedidos seguidos.",
      "Três vezes trinta dá noventa. Com os oitenta de transmissão ficamos em cento e setenta milissegundos. Se achaste que trinta chegava, lembra-te de que nesse instante ainda mal terminou a abertura.",
      "Se retirar a palavra pipelining e mantiver a ligação aberta, passo a ter um RTT de abertura e seis pedidos em série. Sete vezes trinta mais oitenta são duzentos e noventa. É uma palavra que muda a conta toda.",
    ],
  ),
  q(
    "Duas ligações em paralelo",
    [
      row(
        "HTML e cinco imagens. Não persistente. Até duas ligações em simultâneo.",
      ),
      fig(
        355,
        "Primeiro vem o HTML. As imagens são depois pedidas em pares e sobra uma.",
        box(70, 126, 316, 106, "blue"),
        txt(228, 179, "HTML"),
        ...[0, 1, 2, 3, 4].map((i) =>
          at(
            1,
            box(
              475 + 384 * Math.floor(i / 2),
              30 + (i % 2) * 145,
              304,
              106,
              "green",
            ),
            txt(
              627 + 384 * Math.floor(i / 2),
              83 + (i % 2) * 145,
              `imagem ${i + 1}`,
            ),
          ),
        ),
        at(
          1,
          ...[0, 1, 2, 3].map((i) =>
            txt([228, 627, 1011, 1395][i], 326, "2 RTT", "muted", 40),
          ),
        ),
      ),
      row("Despreza a transmissão. Quantos RTT?", 0),
      eq("2 + 3 × 2 = 8 RTT", 2),
    ],
    [
      "Cuidado com a palavra paralelo. Mudámos de modelo. Cada objeto volta a exigir uma ligação própria. Há lugar para duas ao mesmo tempo e desprezamos a transmissão. Não sabemos quais são as imagens antes de o documento chegar. Quantas rondas desenhas?",
      "O documento ocupa a primeira ronda sozinho. Depois vão as imagens um e dois, a seguir três e quatro e a cinco fica sozinha. Cinco a dividir por dois dá dois e meio, portanto são precisas três rondas completas de imagens. Cada uma tem a abertura e o pedido.",
      "Dois RTT do documento e três vezes dois das imagens dão oito RTT. Se a transmissão for relevante, tens de saber como as ligações partilham a capacidade disponível. Não podes multiplicar a capacidade física por dois só por teres aberto duas ligações.",
    ],
  ),
  s(
    "Como é que o site te reconhece?",
    [
      pair(
        570,
        turn(0, 115, "Set-Cookie: sessao=73", "GET /album"),
        turn(1, 348, "o teu álbum", "GET /fotos   ·   Cookie: sessao=73"),
      ),
      row("O servidor associa o identificador a uma sessão.", 1),
      row("Uma ligação TCP nova também pode transportar o cookie.", 2),
    ],
    [
      "HTTP é dito sem estado porque um pedido pode ser interpretado sem uma memória obrigatória dos anteriores no protocolo. Então como é que a Inês muda de página e continua com a sessão iniciada? O servidor pode incluir na resposta o campo Set-Cookie. Aqui escolhi um número pequeno só para se ler bem.",
      "O navegador guarda o valor e, nos pedidos a que se aplica, envia-o no campo Cookie. O servidor consulta a sessão correspondente. O valor pode ser só uma referência. Não precisamos de mandar todas as preferências da Inês em cada pedido.",
      "Se fechar a ligação TCP e abrir outra, o navegador pode continuar a enviar esse identificador enquanto for válido. Assim, persistência de uma ligação e memória de uma sessão são mecanismos diferentes. Um reutiliza o transporte. O outro relaciona pedidos da aplicação.",
    ],
  ),
  pausa(
    "Qual é a última imagem?",
    [
      row(
        "O HTML de A revela duas imagens, uma em A e outra em B. Abre TCP para A. Pede as imagens em paralelo, reutilizando a ligação a A. HTTP/1.1 sem cifragem nem cache de objetos.",
      ),
      table([
        ["Servidor", "RTT", "Tempo de DNS"],
        ["A", "40 ms", "0 ms"],
        ["B", "25 ms", "15 ms"],
      ]),
      row("Ignora a transmissão. Quanto demora a página inteira?"),
      row("HTML · 80 ms. Depois, A leva 40 ms e B leva 15 + 2 × 25 ms.", 1),
      eq("80 + máx(40, 65) = 145 ms", 2),
    ],
    [
      "Marca o instante zero no início da abertura para A. O navegador só fica a saber que precisa de B quando recebe o HTML e pode iniciar a consulta DNS de B logo nessa altura. Desenha duas linhas de tempo e prevê qual das imagens vai aparecer primeiro.",
      "A abertura de TCP para A e o pedido de HTML gastam quarenta milissegundos cada. Aos oitenta, abrem-se dois caminhos de trabalho. Para A basta pedir a imagem. Para B, resolvemos o nome, abrimos a ligação e fazemos o pedido.",
      "A imagem de A chega aos cento e vinte milissegundos. A de B chega aos cento e quarenta e cinco. Embora o RTT de B seja menor, há mais trabalho até ao primeiro byte. Somar as duas durações das imagens seria tratá-las como pedidos em série.",
    ],
  ),
  q(
    "Quanto demora em média?",
    [
      row(
        "Em 100 pedidos, uma cache responde a 80 em 4 ms cada. Os restantes levam 104 ms cada, no total.",
      ),
      fig(
        185,
        "Dez grupos de dez pedidos, oito locais e dois que vão à origem.",
        ...Array.from({ length: 10 }, (_, i) =>
          box(43 + i * 160, 12, 148, 80, i < 8 ? "blue" : "orange"),
        ),
        txt(668, 142, "80 locais", "blue"),
        txt(1472, 142, "20 à origem", "orange"),
      ),
      eq("(80 × 4 + 20 × 104) / 100 = 24 ms", 1),
      row("Se faltar uma cópia válida, a cache consulta a origem.", 2),
    ],
    [
      "Uma cache Web guarda cópias de objetos. Aqui, oitenta em cada cem pedidos podem ser satisfeitos de imediato. Nos restantes já medi cento e quatro milissegundos de ponta a ponta. Qual é a média que os utilizadores observam? E porque é que a média simples entre quatro e cento e quatro estaria errada?",
      "Pesa cada tempo pela frequência respetiva. Ao todo gastamos dois mil e quatrocentos milissegundos nos cem pedidos, vinte e quatro por pedido. Os cento e quatro já incluem a passagem pela cache. Somar mais quatro a essas respostas ia contar trabalho duas vezes.",
      "Este intermediário também se chama proxy. Perante o navegador funciona como servidor. Quando lhe falta uma cópia utilizável, age como cliente do servidor de origem. Oito em cada dez pedidos deixaram de atravessar a ligação até à origem. Isso até pode reduzir as filas para os restantes.",
    ],
  ),
  s(
    "E se o endereço começar por https?",
    [
      row(
        "Para HTTP sobre TCP, acrescentamos TLS entre a aplicação e o transporte.",
      ),
      fig(
        386,
        "A ligação TCP é seguida da negociação TLS e da troca de mensagens HTTP protegidas.",
        ...["TCP", "TLS", "HTTP protegido"].map((v, i) =>
          at(
            i,
            box(
              [35, 439, 923][i],
              80,
              [346, 426, 720][i],
              150,
              ["muted", "orange", "green"][i],
            ),
            txt([208, 652, 1283][i], 156, v),
          ),
        ),
        arrow(36, 316, 1644, 316, "muted", 4),
      ),
      row(
        "TLS verifica a identidade do servidor e protege os dados em trânsito.",
        1,
      ),
      row("Os tempos dependem da versão e de já existir uma sessão.", 2),
    ],
    [
      "Nas contas anteriores escolhemos HTTP simples. Se o endereço começar por HTTPS, há proteção adicional. Vou mostrar a variante com TCP. O tempo volta a avançar para a direita. Abrimos a ligação de transporte, normalmente para a porta quatrocentos e quarenta e três.",
      "A seguir entra o TLS, Transport Layer Security. Na situação habitual o navegador verifica a identidade do servidor através de um certificado e os dois lados combinam como proteger a comunicação. A cifragem limita quem consegue ler os dados em trânsito e a proteção de integridade permite detetar alterações.",
      "Os pedidos e as respostas HTTP viajam protegidos. A negociação pode custar tempo. Não inventes um número fixo de RTT se o problema não especificar o modelo. E não generalizes as contas de HTTP um ponto um a todas as versões. Guarda a ideia mais útil. Conta as dependências entre mensagens.",
    ],
  ),
];
