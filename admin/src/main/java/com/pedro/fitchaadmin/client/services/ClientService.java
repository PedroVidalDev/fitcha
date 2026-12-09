package com.pedro.fitchaadmin.client.services;

import java.util.List;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import com.pedro.fitchaadmin.client.dtos.ClientDTO;
import com.pedro.fitchaadmin.client.dtos.CreateClientDTO;
import com.pedro.fitchaadmin.client.dtos.UpdateClientDTO;
import com.pedro.fitchaadmin.client.entities.Client;
import com.pedro.fitchaadmin.client.repositories.ClientRepository;
import com.pedro.fitchaadmin.common.MediaUrlResolver;
import com.pedro.fitchaadmin.common.pagination.PageInfo;

@Service()
public class ClientService {
    private static final Sort DEFAULT_SORT = Sort.by(
            Sort.Order.desc("createdAt"),
            Sort.Order.desc("id")
    );

    private final ClientRepository repository;
    private final PasswordEncoder passwordEncoder;
    private final MediaUrlResolver mediaUrlResolver;

    public ClientService(
            ClientRepository repository,
            PasswordEncoder passwordEncoder,
            MediaUrlResolver mediaUrlResolver
    ) {
        this.repository = repository;
        this.passwordEncoder = passwordEncoder;
        this.mediaUrlResolver = mediaUrlResolver;
    }

    public Page<ClientDTO> getClients(String query, int page, int size) {
        int safePage = PageInfo.normalizePage(page);
        int safeSize = PageInfo.normalizeSize(size);
        String normalizedQuery = query == null ? "" : query.trim();

        Page<Client> result = findPage(normalizedQuery, PageRequest.of(safePage - 1, safeSize, DEFAULT_SORT));
        if (result.getTotalPages() > 0 && safePage > result.getTotalPages()) {
            result = findPage(normalizedQuery, PageRequest.of(result.getTotalPages() - 1, safeSize, DEFAULT_SORT));
        }

        return result.map(this::toDto);
    }

    public List<ClientDTO> getRecentClients(int limit) {
        int safeLimit = Math.max(1, Math.min(20, limit));
        return repository.findAllByDeletedAtIsNull(PageRequest.of(0, safeLimit, DEFAULT_SORT))
                .getContent()
                .stream()
                .map(this::toDto)
                .toList();
    }

    private Page<Client> findPage(String normalizedQuery, Pageable pageable) {
        if (normalizedQuery.isEmpty()) {
            return repository.findAllByDeletedAtIsNull(pageable);
        }
        return repository.searchActive(normalizedQuery, pageable);
    }

    public ClientDTO getClientById(Long id) {
        Client client = findActiveClient(id);
        return toDto(client);
    }

    public ClientDTO createClient(CreateClientDTO createClientDTO) {
        CreateClientDTO securedClientDTO = new CreateClientDTO(
                createClientDTO.name(),
                createClientDTO.email(),
                passwordEncoder.encode(createClientDTO.password()),
                createClientDTO.credits(),
                createClientDTO.verified()
        );
        Client client = new Client(securedClientDTO);

        repository.save(client);

        return toDto(client);
    }

    public ClientDTO updateClient(Long id, UpdateClientDTO updateClientDTO) {
        Client client = findActiveClient(id);

        String encodedPassword = updateClientDTO.password();
        if (encodedPassword != null && !encodedPassword.isBlank()) {
            encodedPassword = passwordEncoder.encode(encodedPassword);
        } else {
            encodedPassword = null;
        }

        client.updateFields(new UpdateClientDTO(
                updateClientDTO.name(),
                updateClientDTO.email(),
                encodedPassword,
                updateClientDTO.credits(),
                updateClientDTO.verified()
        ));

        repository.save(client);
        return toDto(client);
    }

    public void deleteClient(Long id) {
        Client client = findActiveClient(id);

        client.softDelete();
        repository.save(client);
    }

    public long countClients() {
        return repository.countByDeletedAtIsNull();
    }

    private Client findActiveClient(Long id) {
        return repository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new RuntimeException("Client with ID " + id + " not found!"));
    }

    private ClientDTO toDto(Client client) {
        return new ClientDTO(client, mediaUrlResolver.resolve(client.getAvatar()));
    }
}
