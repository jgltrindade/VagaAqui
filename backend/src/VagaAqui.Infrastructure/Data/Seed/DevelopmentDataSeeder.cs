using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using VagaAqui.Application.Common;
using VagaAqui.Application.Interfaces;
using VagaAqui.Domain.Entities;
using VagaAqui.Domain.Enums;

namespace VagaAqui.Infrastructure.Data.Seed;

/// <summary>
/// Dados fictícios para desenvolvimento: empresas, estabelecimentos espalhados pela Grande Florianópolis
/// (de 1 a ~50 km do Centro, para testar todos os raios de busca), vagas variadas e candidatos.
/// Coordenadas fixas: o seed não consulta o serviço de geocodificação.
/// Todas as contas usam o domínio reservado <c>.test</c> e a senha <see cref="Password"/>.
/// </summary>
public sealed class DevelopmentDataSeeder(
    AppDbContext db,
    IPasswordHasher passwordHasher,
    TimeProvider timeProvider,
    ILogger<DevelopmentDataSeeder> logger)
{
    public const string Password = "VagaAqui@2026";
    public const string EmailDomain = "@vagaaqui.test";

    /// <returns><c>true</c> se algum dado foi inserido.</returns>
    public async Task<bool> SeedAsync(CancellationToken cancellationToken = default)
    {
        var createdBase = await SeedBaseAsync(cancellationToken);
        var createdApplications = await SeedApplicationsAsync(cancellationToken);
        if (!createdBase && !createdApplications)
        {
            logger.LogInformation("Dados de desenvolvimento já existem; nada a fazer.");
        }

        return createdBase || createdApplications;
    }

    /// <summary>
    /// Candidaturas (em vários estágios) e favoritos dos candidatos de teste. Etapa separada e
    /// idempotente: também roda em bancos que receberam o seed antes da Etapa 6.
    /// </summary>
    private async Task<bool> SeedApplicationsAsync(CancellationToken cancellationToken)
    {
        // Projeção no SQL: o e-mail vem do User, que não estaria carregado num ToDictionary sobre a entidade.
        var candidates = await db.Candidates
            .Where(c => c.User.Email.EndsWith(EmailDomain))
            .Select(c => new { c.User.Email, c.Id })
            .ToDictionaryAsync(c => c.Email, c => c.Id, cancellationToken);
        if (candidates.Count == 0 || await db.Applications.AnyAsync(a => candidates.Values.Contains(a.CandidateId), cancellationToken))
        {
            return false;
        }

        var jobs = await db.Jobs
            .Where(j => j.Company.User.Email.EndsWith(EmailDomain))
            .Select(j => new { j.Id, j.Title })
            .ToListAsync(cancellationToken);
        int JobId(string title) => jobs.First(j => j.Title == title).Id;
        var now = timeProvider.GetUtcNow().UtcDateTime;

        (string Email, string Job, ApplicationStatus Status, int DaysAgo, string? Message)[] applications =
        [
            ($"candidata.ana{EmailDomain}", "Atendente de balcão", ApplicationStatus.Submitted, 1,
                "Olá! Tenho experiência com atendimento e moro perto da loja do Centro."),
            ($"candidata.ana{EmailDomain}", "Operador(a) de caixa", ApplicationStatus.UnderReview, 4, null),
            ($"candidata.ana{EmailDomain}", "Recepcionista de hotel", ApplicationStatus.InSelection, 9,
                "Tenho inglês intermediário e disponibilidade para a escala 12x36."),
            ($"candidato.bruno{EmailDomain}", "Desenvolvedor(a) .NET júnior", ApplicationStatus.UnderReview, 2,
                "Estou no 5º semestre de Sistemas de Informação e desenvolvo projetos em C#."),
            ($"candidata.carla{EmailDomain}", "Auxiliar de logística", ApplicationStatus.Submitted, 1, null),
            ($"candidata.carla{EmailDomain}", "Camareira(o)", ApplicationStatus.Rejected, 6, null),
        ];

        foreach (var (email, job, status, daysAgo, message) in applications)
        {
            db.Applications.Add(new JobApplication
            {
                CandidateId = candidates[email],
                JobId = JobId(job),
                Status = status,
                Message = message,
                AppliedAt = now.AddDays(-daysAgo),
                StatusUpdatedAt = now.AddDays(-daysAgo / 2.0),
            });
        }

        Favorite[] favorites =
        [
            new() { CandidateId = candidates[$"candidata.ana{EmailDomain}"], JobId = JobId("Confeiteiro(a)"), CreatedAt = now.AddDays(-2) },
            new() { CandidateId = candidates[$"candidato.bruno{EmailDomain}"], JobId = JobId("Analista de marketing digital"), CreatedAt = now.AddDays(-1) },
        ];
        foreach (var favorite in favorites)
        {
            if (!await db.Favorites.AnyAsync(f => f.CandidateId == favorite.CandidateId && f.JobId == favorite.JobId, cancellationToken))
            {
                db.Favorites.Add(favorite);
            }
        }

        await db.SaveChangesAsync(cancellationToken);
        logger.LogInformation("Seed: {Count} candidaturas e 2 favoritos de exemplo.", applications.Length);
        return true;
    }

    private async Task<bool> SeedBaseAsync(CancellationToken cancellationToken)
    {
        if (await db.Users.AnyAsync(u => u.Email.EndsWith(EmailDomain), cancellationToken))
        {
            return false;
        }

        var now = timeProvider.GetUtcNow().UtcDateTime;
        var today = BrazilTime.Today(timeProvider);
        var hash = passwordHasher.Hash(Password);

        var companies = CompanySeeds().Select(seed => BuildCompany(seed, hash)).ToList();
        db.Companies.AddRange(companies);
        await db.SaveChangesAsync(cancellationToken);

        var establishments = companies.SelectMany(c => c.Establishments).ToDictionary(e => e.Name);
        foreach (var seed in JobSeeds())
        {
            var establishment = establishments[seed.Establishment];
            db.Jobs.Add(new Job
            {
                CompanyId = establishment.CompanyId,
                EstablishmentId = establishment.Id,
                CategoryId = seed.CategoryId,
                Title = seed.Title,
                Description = seed.Description,
                Responsibilities = seed.Responsibilities,
                Requirements = seed.Requirements,
                DesirableRequirements = seed.Desirable,
                SalaryMin = seed.SalaryMin,
                SalaryMax = seed.SalaryMax,
                ContractType = seed.Contract,
                WorkSchedule = seed.Schedule,
                Benefits = seed.Benefits,
                ExperienceLevel = seed.Level,
                Status = seed.Status,
                PublishedAt = seed.Status == JobStatus.Draft ? null : now.AddDays(-seed.PublishedDaysAgo),
                ApplicationDeadline = today.AddDays(seed.DeadlineInDays),
            });
        }

        db.Candidates.AddRange(CandidateSeeds(hash, today));
        await db.SaveChangesAsync(cancellationToken);

        logger.LogInformation(
            "Seed concluído: {Companies} empresas, {Establishments} estabelecimentos, {Jobs} vagas e 3 candidatos. Senha de todas as contas: {Password}",
            companies.Count, establishments.Count, JobSeeds().Count, Password);
        return true;
    }

    private static Company BuildCompany(CompanySeed seed, string passwordHash) => new()
    {
        LegalName = seed.LegalName,
        TradeName = seed.TradeName,
        Description = seed.Description,
        Phone = seed.Phone,
        User = new User { Email = seed.Email, PasswordHash = passwordHash, Role = UserRole.Company },
        Establishments = seed.Establishments.Select(e => new Establishment
        {
            Name = e.Name,
            ZipCode = e.ZipCode,
            Street = e.Street,
            Number = e.Number,
            Neighborhood = e.Neighborhood,
            City = e.City,
            State = "SC",
            Latitude = e.Latitude,
            Longitude = e.Longitude,
        }).ToList(),
    };

    private sealed record EstablishmentSeed(
        string Name, string ZipCode, string Street, string Number, string Neighborhood, string City, decimal Latitude, decimal Longitude);

    private sealed record CompanySeed(
        string Email, string TradeName, string LegalName, string Description, string Phone, EstablishmentSeed[] Establishments);

    private sealed record JobSeed(
        string Establishment,
        int CategoryId,
        string Title,
        ContractType Contract,
        ExperienceLevel Level,
        decimal? SalaryMin,
        decimal? SalaryMax,
        string Schedule,
        string Description,
        string Responsibilities,
        string Requirements,
        string? Desirable,
        string? Benefits,
        int DeadlineInDays = 30,
        int PublishedDaysAgo = 3,
        JobStatus Status = JobStatus.Published);

    private static CompanySeed[] CompanySeeds() =>
    [
        new($"padaria{EmailDomain}", "Padaria Pão da Ilha", "Pão da Ilha Panificadora Ltda",
            "Padaria artesanal com duas lojas na Ilha, conhecida pelo pão de fermentação natural.", "4833330001",
            [
                new("Pão da Ilha — Centro", "88010001", "Rua Felipe Schmidt", "300", "Centro", "Florianópolis", -27.596600m, -48.549900m),
                new("Pão da Ilha — Estreito", "88075001", "Rua Fúlvio Aducci", "850", "Estreito", "Florianópolis", -27.589500m, -48.579500m),
            ]),
        new($"mercado{EmailDomain}", "Mercado Bom Preço", "Bom Preço Comércio de Alimentos Ltda",
            "Rede regional de supermercados de bairro.", "4833330002",
            [
                new("Bom Preço — Trindade", "88036002", "Rua Lauro Linhares", "1200", "Trindade", "Florianópolis", -27.589300m, -48.519700m),
                new("Bom Preço — Kobrasol", "88102000", "Avenida Lédio João Martins", "400", "Kobrasol", "São José", -27.595300m, -48.616800m),
                new("Bom Preço — Canasvieiras", "88054000", "Avenida das Nações", "120", "Canasvieiras", "Florianópolis", -27.430000m, -48.461000m),
            ]),
        new($"clinica{EmailDomain}", "Clínica Vida Plena", "Vida Plena Serviços Médicos Ltda",
            "Clínica multiprofissional com atendimento particular e por convênios.", "4833330003",
            [
                new("Vida Plena — Itacorubi", "88034001", "Rodovia Admar Gonzaga", "1500", "Itacorubi", "Florianópolis", -27.585000m, -48.503000m),
            ]),
        new($"techmar{EmailDomain}", "TechMar Soluções", "TechMar Tecnologia e Sistemas Ltda",
            "Empresa de software que desenvolve sistemas de gestão para o varejo.", "4833330004",
            [
                new("TechMar — Escritório Centro", "88015530", "Rua Bocaiúva", "2000", "Centro", "Florianópolis", -27.587800m, -48.546200m),
            ]),
        new($"hotel{EmailDomain}", "Hotel Brisa do Mar", "Brisa do Mar Hotelaria Ltda",
            "Hotéis à beira-mar no norte e no leste da Ilha.", "4833330005",
            [
                new("Brisa do Mar — Ingleses", "88058500", "Rua das Gaivotas", "500", "Ingleses do Rio Vermelho", "Florianópolis", -27.435500m, -48.396500m),
                new("Brisa do Mar — Lagoa", "88062400", "Avenida das Rendeiras", "900", "Lagoa da Conceição", "Florianópolis", -27.604000m, -48.472000m),
            ]),
        new($"logsul{EmailDomain}", "LogSul Transportes", "LogSul Transportes e Logística Ltda",
            "Transportadora com centros de distribuição na região metropolitana.", "4833330006",
            [
                new("LogSul — CD Palhoça", "88130000", "Avenida Barão do Rio Branco", "700", "Centro", "Palhoça", -27.645000m, -48.669000m),
                new("LogSul — CD Biguaçu", "88160000", "Rua Getúlio Vargas", "300", "Centro", "Biguaçu", -27.494500m, -48.659000m),
            ]),
        new($"escola{EmailDomain}", "Escola Aprender Mais", "Aprender Mais Educação Infantil Ltda",
            "Escola de educação infantil e ensino fundamental.", "4833330007",
            [
                new("Aprender Mais — Campeche", "88063000", "Avenida Pequeno Príncipe", "1100", "Campeche", "Florianópolis", -27.683000m, -48.490000m),
            ]),
        new($"construtora{EmailDomain}", "Construtora Horizonte", "Horizonte Engenharia e Construções Ltda",
            "Construtora de obras residenciais no litoral catarinense.", "4833330008",
            [
                new("Horizonte — Obra Tijucas", "88200000", "Rua Coronel Büchele", "200", "Centro", "Tijucas", -27.241000m, -48.633500m),
                new("Horizonte — Obra Garopaba", "88495000", "Rua João Orestes de Araújo", "150", "Centro", "Garopaba", -28.026200m, -48.618800m),
            ]),
    ];

    private static List<JobSeed> JobSeeds() =>
    [
        new("Pão da Ilha — Centro", 4, "Padeiro(a)", ContractType.Clt, ExperienceLevel.Junior, 2400, 2900,
            "44h semanais, escala 6x1, início às 5h",
            "Buscamos padeiro(a) para a produção diária de pães artesanais e de fermentação natural.",
            "Preparar massas, controlar a fermentação e assar os pães; organizar a produção conforme a demanda; manter a cozinha limpa.",
            "Experiência com panificação; disponibilidade para o início da manhã.",
            "Curso de panificação.", "Vale-transporte, refeição no local e cesta básica."),
        new("Pão da Ilha — Centro", 2, "Atendente de balcão", ContractType.Clt, ExperienceLevel.NoExperience, 1700, 1900,
            "44h semanais, escala 6x1",
            "Vaga para atendimento ao cliente no balcão e no caixa da loja do Centro.",
            "Atender clientes; organizar a vitrine; operar o caixa.",
            "Ensino médio completo; gostar de lidar com pessoas.",
            null, "Vale-transporte e refeição no local.", PublishedDaysAgo: 1),
        new("Pão da Ilha — Estreito", 4, "Confeiteiro(a)", ContractType.Clt, ExperienceLevel.MidLevel, 2800, 3400,
            "44h semanais, segunda a sábado",
            "Produção de bolos, tortas e doces finos para a loja do Estreito.",
            "Preparar recheios e coberturas; montar e decorar bolos; controlar o estoque de insumos.",
            "Experiência comprovada em confeitaria.",
            "Conhecimento em confeitaria sem glúten.", "Vale-transporte, refeição e plano odontológico.", PublishedDaysAgo: 6),
        new("Bom Preço — Trindade", 3, "Operador(a) de caixa", ContractType.Clt, ExperienceLevel.NoExperience, 1650, 1800,
            "44h semanais, escala 6x1",
            "Operador(a) de caixa para o supermercado da Trindade, próximo à UFSC.",
            "Registrar compras; receber pagamentos; atender clientes com cordialidade.",
            "Ensino médio completo.", null, "Vale-transporte, vale-alimentação e desconto nas compras."),
        new("Bom Preço — Trindade", 3, "Repositor(a) de mercadorias", ContractType.Temporary, ExperienceLevel.NoExperience, 1600, null,
            "44h semanais por 3 meses",
            "Contratação temporária para o período de alta temporada.",
            "Repor produtos nas gôndolas; conferir validade; organizar o depósito.",
            "Disponibilidade imediata.", null, "Vale-transporte.", DeadlineInDays: 10),
        new("Bom Preço — Kobrasol", 1, "Assistente administrativo", ContractType.Clt, ExperienceLevel.Junior, 2200, 2600,
            "40h semanais, segunda a sexta, 8h às 17h",
            "Apoio às rotinas administrativas da loja de São José.",
            "Lançar notas fiscais; controlar planilhas; apoiar o RH com documentos de admissão.",
            "Ensino médio completo; pacote Office.", "Curso técnico em administração.",
            "Vale-transporte, vale-alimentação e plano de saúde.", PublishedDaysAgo: 8),
        new("Bom Preço — Canasvieiras", 3, "Açougueiro(a)", ContractType.Clt, ExperienceLevel.MidLevel, 2500, 3000,
            "44h semanais, escala 6x1",
            "Profissional para o açougue da loja de Canasvieiras.",
            "Cortar e embalar carnes; atender clientes; manter a higiene do setor.",
            "Experiência como açougueiro(a).", null, "Vale-transporte e vale-alimentação.", PublishedDaysAgo: 2),
        new("Vida Plena — Itacorubi", 5, "Técnico(a) de enfermagem", ContractType.Clt, ExperienceLevel.Junior, 2600, 3100,
            "Escala 12x36, diurno",
            "Técnico(a) de enfermagem para atendimento ambulatorial.",
            "Realizar procedimentos de enfermagem; acolher pacientes; registrar atendimentos no prontuário.",
            "Curso técnico em enfermagem e registro ativo no COREN.", "Experiência em clínica.",
            "Plano de saúde, vale-transporte e refeição."),
        new("Vida Plena — Itacorubi", 2, "Recepcionista", ContractType.Clt, ExperienceLevel.NoExperience, 1800, 2000,
            "40h semanais, segunda a sexta",
            "Recepção de pacientes e agendamento de consultas.",
            "Recepcionar pacientes; agendar consultas; confirmar atendimentos por telefone.",
            "Ensino médio completo; boa comunicação.", null, "Vale-transporte e plano de saúde.", Status: JobStatus.Paused),
        new("TechMar — Escritório Centro", 7, "Desenvolvedor(a) .NET júnior", ContractType.Clt, ExperienceLevel.Junior, 3500, 4500,
            "40h semanais, segunda a sexta, presencial",
            "Desenvolvimento e manutenção de APIs em C# para nossos sistemas de gestão.",
            "Implementar funcionalidades em ASP.NET Core; escrever testes; participar de revisões de código.",
            "Conhecimento em C#, SQL e Git.", "Experiência com Angular.",
            "Vale-refeição, plano de saúde e auxílio educação."),
        new("TechMar — Escritório Centro", 7, "Estágio em suporte técnico", ContractType.Internship, ExperienceLevel.Internship, 1400, null,
            "30h semanais, 13h às 19h",
            "Estágio em suporte aos clientes dos nossos sistemas.",
            "Atender chamados; registrar dúvidas e problemas; apoiar a implantação de sistemas.",
            "Cursando Sistemas de Informação, Ciência da Computação ou áreas afins.", null,
            "Bolsa-auxílio e vale-transporte.", Status: JobStatus.Draft),
        new("TechMar — Escritório Centro", 16, "Analista de marketing digital", ContractType.Pj, ExperienceLevel.MidLevel, 4000, 5500,
            "40h semanais, segunda a sexta",
            "Planejamento e execução de campanhas digitais para nossos produtos.",
            "Gerenciar redes sociais e anúncios; analisar métricas; produzir conteúdo.",
            "Experiência com gestão de tráfego pago.", null, null, PublishedDaysAgo: 12),
        new("Brisa do Mar — Ingleses", 13, "Recepcionista de hotel", ContractType.Clt, ExperienceLevel.Junior, 2000, 2400,
            "Escala 12x36",
            "Recepção de hóspedes no hotel dos Ingleses.",
            "Realizar check-in e check-out; atender hóspedes; controlar reservas.",
            "Inglês ou espanhol intermediário.", "Experiência em hotelaria.", "Refeição no local e vale-transporte."),
        new("Brisa do Mar — Ingleses", 11, "Camareira(o)", ContractType.Temporary, ExperienceLevel.NoExperience, 1700, null,
            "44h semanais durante a temporada",
            "Contratação temporária para o verão.",
            "Arrumar e higienizar apartamentos; repor enxoval e amenidades.",
            "Disponibilidade aos finais de semana.", null, "Refeição no local e vale-transporte.", DeadlineInDays: 15),
        new("Brisa do Mar — Lagoa", 4, "Cozinheiro(a)", ContractType.Clt, ExperienceLevel.MidLevel, 2700, 3200,
            "44h semanais, escala 6x1",
            "Cozinheiro(a) para o restaurante do hotel na Lagoa da Conceição.",
            "Preparar pratos do cardápio; controlar estoque; seguir as normas de segurança alimentar.",
            "Experiência em cozinha de restaurante.", "Conhecimento em frutos do mar.", "Refeição no local e vale-transporte."),
        new("Brisa do Mar — Lagoa", 13, "Garçom/Garçonete", ContractType.SelfEmployed, ExperienceLevel.Junior, null, null,
            "Finais de semana e feriados",
            "Atendimento no restaurante do hotel em eventos e finais de semana.",
            "Atender mesas; servir pratos e bebidas; organizar o salão.",
            "Experiência em atendimento.", null, null, DeadlineInDays: -5, PublishedDaysAgo: 40),
        new("LogSul — CD Palhoça", 8, "Motorista de caminhão (CNH E)", ContractType.Clt, ExperienceLevel.Senior, 4200, 5200,
            "44h semanais, rotas regionais",
            "Motorista para entregas na Grande Florianópolis e litoral.",
            "Conduzir caminhão nas rotas definidas; conferir cargas; zelar pelo veículo.",
            "CNH categoria E e curso MOPP.", null, "Plano de saúde, seguro de vida e refeição."),
        new("LogSul — CD Palhoça", 8, "Auxiliar de logística", ContractType.Clt, ExperienceLevel.NoExperience, 1800, 2100,
            "44h semanais, turno da noite",
            "Auxiliar para separação e conferência de pedidos.",
            "Separar pedidos; conferir notas; carregar e descarregar caminhões.",
            "Ensino fundamental completo.", null, "Adicional noturno, vale-transporte e refeição.", PublishedDaysAgo: 5),
        new("LogSul — CD Biguaçu", 10, "Operador(a) de empilhadeira", ContractType.Clt, ExperienceLevel.Junior, 2400, 2700,
            "44h semanais",
            "Operação de empilhadeira no centro de distribuição de Biguaçu.",
            "Movimentar e armazenar cargas; controlar o inventário; seguir normas de segurança.",
            "Curso de operador de empilhadeira válido.", null, "Vale-transporte e refeição."),
        new("Aprender Mais — Campeche", 6, "Professor(a) de educação infantil", ContractType.Clt, ExperienceLevel.MidLevel, 3000, 3600,
            "30h semanais, período matutino",
            "Professor(a) regente para turma de 4 anos.",
            "Planejar e conduzir atividades pedagógicas; acompanhar o desenvolvimento das crianças; conversar com as famílias.",
            "Licenciatura em Pedagogia.", "Pós-graduação em educação infantil.", "Bolsa de estudos para filhos e vale-transporte."),
        new("Aprender Mais — Campeche", 11, "Auxiliar de serviços gerais", ContractType.Clt, ExperienceLevel.NoExperience, 1600, 1750,
            "44h semanais",
            "Limpeza e conservação das instalações da escola.",
            "Higienizar salas e banheiros; apoiar a organização de eventos.",
            "Ensino fundamental.", null, "Vale-transporte.", Status: JobStatus.Closed),
        new("Horizonte — Obra Tijucas", 9, "Pedreiro(a)", ContractType.Clt, ExperienceLevel.MidLevel, 2800, 3500,
            "44h semanais, segunda a sexta",
            "Pedreiro(a) para obra residencial em Tijucas.",
            "Executar alvenaria, reboco e assentamento de pisos conforme o projeto.",
            "Experiência comprovada em construção civil.", null, "Vale-transporte, café da manhã e almoço."),
        new("Horizonte — Obra Garopaba", 9, "Mestre de obras", ContractType.Clt, ExperienceLevel.Specialist, 6000, 8000,
            "44h semanais",
            "Responsável pela execução da obra residencial em Garopaba.",
            "Coordenar equipes; controlar cronograma e materiais; garantir a segurança da obra.",
            "Experiência como mestre de obras em obras residenciais.", "Curso técnico em edificações.",
            "Plano de saúde, veículo da empresa e refeição.", PublishedDaysAgo: 9),
    ];

    private static Candidate[] CandidateSeeds(string passwordHash, DateOnly today) =>
    [
        new()
        {
            FullName = "Ana Beatriz Teste",
            Phone = "48999990001",
            City = "Florianópolis",
            State = "SC",
            ProfessionalSummary = "Atendente com 3 anos de experiência em varejo, procurando oportunidade perto do Centro.",
            User = new User { Email = $"candidata.ana{EmailDomain}", PasswordHash = passwordHash, Role = UserRole.Candidate },
            Experiences =
            [
                new() { CompanyName = "Loja Exemplo", Position = "Atendente", StartDate = today.AddYears(-3), EndDate = today.AddMonths(-2),
                        Description = "Atendimento ao cliente, caixa e organização de vitrine." },
            ],
            Educations =
            [
                new() { Institution = "Escola Estadual Exemplo", Course = "Ensino médio", Level = EducationLevel.HighSchool,
                        StartDate = today.AddYears(-8), EndDate = today.AddYears(-5) },
            ],
        },
        new()
        {
            FullName = "Bruno Teste Oliveira",
            Phone = "48999990002",
            City = "São José",
            State = "SC",
            ProfessionalSummary = "Estudante de Sistemas de Informação em busca de estágio ou vaga júnior em tecnologia.",
            User = new User { Email = $"candidato.bruno{EmailDomain}", PasswordHash = passwordHash, Role = UserRole.Candidate },
            Educations =
            [
                new() { Institution = "Universidade Exemplo", Course = "Sistemas de Informação", Level = EducationLevel.Undergraduate,
                        StartDate = today.AddYears(-2) },
            ],
        },
        new()
        {
            FullName = "Carla Teste Mendes",
            City = "Palhoça",
            State = "SC",
            ProfessionalSummary = "Procurando o primeiro emprego, com disponibilidade de horário.",
            User = new User { Email = $"candidata.carla{EmailDomain}", PasswordHash = passwordHash, Role = UserRole.Candidate },
        },
    ];
}
