# API do VagaAqui (ASP.NET Core). As imagens base são multiplataforma: funciona em x64 e em ARM
# (por exemplo, nas VMs Ampere do Always Free da Oracle Cloud).
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

# Restaura primeiro: esta camada fica em cache enquanto os .csproj não mudam.
COPY global.json Directory.Build.props Directory.Packages.props ./
COPY src/VagaAqui.Domain/VagaAqui.Domain.csproj src/VagaAqui.Domain/
COPY src/VagaAqui.Application/VagaAqui.Application.csproj src/VagaAqui.Application/
COPY src/VagaAqui.Infrastructure/VagaAqui.Infrastructure.csproj src/VagaAqui.Infrastructure/
COPY src/VagaAqui.API/VagaAqui.API.csproj src/VagaAqui.API/
RUN dotnet restore src/VagaAqui.API/VagaAqui.API.csproj

COPY src/ src/
RUN dotnet publish src/VagaAqui.API/VagaAqui.API.csproj -c Release -o /app --no-restore -p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app

# Currículos e logotipos ficam num volume montado em /app/storage, gravável pelo usuário sem privilégios da imagem.
RUN mkdir -p /app/storage && chown "$APP_UID" /app/storage
COPY --from=build /app .

USER $APP_UID
ENV ASPNETCORE_HTTP_PORTS=8080 \
    Storage__RootPath=/app/storage
EXPOSE 8080
ENTRYPOINT ["dotnet", "VagaAqui.API.dll"]
